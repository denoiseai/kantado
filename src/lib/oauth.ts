import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { MongoClient, type Collection, type Db } from "mongodb";
import type { User } from "./domain";

/**
 * OAuth 2.1 del MCP de gerente (conector oficial de Muse).
 * - Authorization code + PKCE S256 obligatorio, sin implicit ni password grant.
 * - Registro dinámico RFC 7591 y Client ID Metadata Documents (CIMD).
 * - Descubrimiento RFC 9728 (protected resource) + RFC 8414 (authorization server).
 * - Resource indicator RFC 8707: el token solo vale para /api/mcp/gerente.
 * - Access token opaco corto (15 min), refresh rotado con detección de reuso
 *   (revoca la familia entera), revocación RFC 7009 e introspección RFC 7662.
 * - Todo token/código/secreto se guarda hasheado (SHA-256), nunca en claro.
 * - Scopes por persona/tenant/local: la identidad sale del token, no de argumentos.
 */

export const OAUTH_SCOPES = ["kantado:consultar", "kantado:carta", "offline_access"] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];
export const SCOPE_DESCRIPTIONS: Record<string, string> = {
  "kantado:consultar": "Consultar ventas, pedidos, carta, stock, personal, caja y auditoría de tu local",
  "kantado:carta": "Proponer cambios de carta y aplicarlos solo tras tu confirmación explícita (CONFIRMO)",
  offline_access: "Mantener la conexión sin volver a autorizar cada vez (refresh token revocable)",
};
export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 30 * 24 * 3600;
export const CODE_TTL_SECONDS = 5 * 60;

export interface OAuthClient {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  grantTypes: string[];
  tokenEndpointAuthMethod: "none" | "client_secret_post" | "client_secret_basic";
  secretHash?: string;
  source: "dynamic" | "cimd";
  createdAt: string;
  metadataFetchedAt?: string;
}
export interface OAuthCode {
  codeHash: string;
  clientId: string;
  userId: string;
  tenantId: string;
  localId: string;
  scopes: string[];
  redirectUri: string;
  codeChallenge: string;
  resource: string;
  expiresAt: string;
  usedAt?: string;
}
export interface OAuthToken {
  tokenHash: string;
  kind: "access" | "refresh";
  familyId: string;
  clientId: string;
  userId: string;
  tenantId: string;
  localId: string;
  scopes: string[];
  resource: string;
  expiresAt: string;
  revokedAt?: string;
  replacedByHash?: string;
}

export interface OAuthStore {
  getClient(clientId: string): Promise<OAuthClient | null>;
  putClient(client: OAuthClient): Promise<void>;
  putCode(code: OAuthCode): Promise<void>;
  /** Marca el código como usado de forma atómica; null si no existe/ya usado. */
  consumeCode(codeHash: string): Promise<OAuthCode | null>;
  putToken(token: OAuthToken): Promise<void>;
  getToken(tokenHash: string): Promise<OAuthToken | null>;
  /** Rotación atómica de refresh: solo gana quien lo presenta primero. */
  rotateRefresh(tokenHash: string, replacedByHash: string): Promise<OAuthToken | null>;
  revokeToken(tokenHash: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
}

export class MemoryOAuthStore implements OAuthStore {
  clients = new Map<string, OAuthClient>();
  codes = new Map<string, OAuthCode>();
  tokens = new Map<string, OAuthToken>();
  async getClient(id: string) { return this.clients.get(id) ?? null; }
  async putClient(c: OAuthClient) { this.clients.set(c.clientId, c); }
  async putCode(c: OAuthCode) { this.codes.set(c.codeHash, c); }
  async consumeCode(hash: string) {
    const c = this.codes.get(hash);
    if (!c || c.usedAt) return null;
    c.usedAt = new Date().toISOString();
    return c;
  }
  async putToken(t: OAuthToken) { this.tokens.set(t.tokenHash, t); }
  async getToken(hash: string) { return this.tokens.get(hash) ?? null; }
  async rotateRefresh(hash: string, replacedByHash: string) {
    const t = this.tokens.get(hash);
    if (!t || t.kind !== "refresh" || t.revokedAt || t.replacedByHash) return null;
    t.replacedByHash = replacedByHash;
    t.revokedAt = new Date().toISOString();
    return t;
  }
  async revokeToken(hash: string) { const t = this.tokens.get(hash); if (t && !t.revokedAt) t.revokedAt = new Date().toISOString(); }
  async revokeFamily(familyId: string) {
    for (const t of this.tokens.values()) if (t.familyId === familyId && !t.revokedAt) t.revokedAt = new Date().toISOString();
  }
}

let mongoClientPromise: Promise<MongoClient> | undefined;
let oauthInitPromise: Promise<void> | undefined;
async function oauthDb(): Promise<Db> {
  mongoClientPromise ??= new MongoClient(process.env.MONGODB_URI!).connect();
  const client = await mongoClientPromise;
  const database = client.db(process.env.MONGODB_DB || "kantado");
  oauthInitPromise ??= (async () => {
    await database.collection("oauth_clients").createIndex({ clientId: 1 }, { unique: true });
    await database.collection("oauth_codes").createIndex({ codeHash: 1 }, { unique: true });
    await database.collection("oauth_codes").createIndex({ expiresAtDate: 1 }, { expireAfterSeconds: 0 });
    await database.collection("oauth_tokens").createIndex({ tokenHash: 1 }, { unique: true });
    await database.collection("oauth_tokens").createIndex({ familyId: 1 });
    await database.collection("oauth_tokens").createIndex({ userId: 1, tenantId: 1, localId: 1 });
    await database.collection("oauth_tokens").createIndex({ expiresAtDate: 1 }, { expireAfterSeconds: 0 });
  })().catch((e) => { oauthInitPromise = undefined; throw e; });
  await oauthInitPromise;
  return database;
}
const strip = <T>(doc: unknown): T | null => {
  if (!doc) return null;
  const { _id, expiresAtDate, ...rest } = doc as Record<string, unknown>;
  return rest as T;
};

export class MongoOAuthStore implements OAuthStore {
  private async col(name: string): Promise<Collection> { return (await oauthDb()).collection(name); }
  async getClient(clientId: string) { return strip<OAuthClient>(await (await this.col("oauth_clients")).findOne({ clientId })); }
  async putClient(client: OAuthClient) {
    await (await this.col("oauth_clients")).updateOne({ clientId: client.clientId }, { $set: client }, { upsert: true });
  }
  async putCode(code: OAuthCode) {
    await (await this.col("oauth_codes")).insertOne({ ...code, expiresAtDate: new Date(code.expiresAt) });
  }
  async consumeCode(codeHash: string) {
    const doc = await (await this.col("oauth_codes")).findOneAndUpdate(
      { codeHash, usedAt: { $exists: false } },
      { $set: { usedAt: new Date().toISOString() } },
      { returnDocument: "after" },
    );
    return strip<OAuthCode>(doc);
  }
  async putToken(token: OAuthToken) {
    await (await this.col("oauth_tokens")).insertOne({ ...token, expiresAtDate: new Date(token.expiresAt) });
  }
  async getToken(tokenHash: string) { return strip<OAuthToken>(await (await this.col("oauth_tokens")).findOne({ tokenHash })); }
  async rotateRefresh(tokenHash: string, replacedByHash: string) {
    const doc = await (await this.col("oauth_tokens")).findOneAndUpdate(
      { tokenHash, kind: "refresh", revokedAt: { $exists: false }, replacedByHash: { $exists: false } },
      { $set: { replacedByHash, revokedAt: new Date().toISOString() } },
      { returnDocument: "after" },
    );
    return strip<OAuthToken>(doc);
  }
  async revokeToken(tokenHash: string) {
    await (await this.col("oauth_tokens")).updateOne({ tokenHash, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date().toISOString() } });
  }
  async revokeFamily(familyId: string) {
    await (await this.col("oauth_tokens")).updateMany({ familyId, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date().toISOString() } });
  }
}

const globalOAuth = globalThis as typeof globalThis & { kantadoOAuthStore?: OAuthStore };
export function oauthStore(): OAuthStore {
  globalOAuth.kantadoOAuthStore ??= process.env.MONGODB_URI ? new MongoOAuthStore() : new MemoryOAuthStore();
  return globalOAuth.kantadoOAuthStore;
}

// ---------- utilidades ----------
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = (prefix: string) => `${prefix}_${randomBytes(32).toString("base64url")}`;
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function publicOrigin(req: Request): string {
  const configured = process.env.KANTADO_PUBLIC_URL?.replace(/\/$/, "");
  if (configured) return configured;
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") || url.host;
  return `${proto}://${host}`;
}
export const mcpResource = (origin: string) => `${origin}/api/mcp/gerente`;

export class OAuthError extends Error {
  constructor(public error: string, public description: string, public status = 400) { super(description); }
}
const invalid = (d: string) => new OAuthError("invalid_request", d);

export function parseScopes(raw: string | null | undefined): string[] {
  if (!raw?.trim()) return ["kantado:consultar"];
  const scopes = [...new Set(raw.trim().split(/\s+/))];
  for (const s of scopes) if (!(OAUTH_SCOPES as readonly string[]).includes(s)) throw new OAuthError("invalid_scope", `Scope no soportado: ${s}`);
  return scopes;
}

export function validateRedirectUri(uri: string): string {
  let url: URL;
  try { url = new URL(uri); } catch { throw invalid(`redirect_uri no válida: ${uri}`); }
  if (url.hash) throw invalid("redirect_uri no puede llevar fragmento (#)");
  if (url.username || url.password) throw invalid("redirect_uri no puede llevar credenciales");
  const loopback = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback))
    throw invalid("redirect_uri debe ser HTTPS (o http://localhost para desarrollo)");
  return uri;
}

const cleanName = (name: unknown) =>
  typeof name === "string" && name.trim() ? name.trim().slice(0, 120).replace(/[<>"']/g, "") : "Cliente MCP";

// ---------- registro de clientes (RFC 7591 + CIMD) ----------
export async function registerClient(store: OAuthStore, body: Record<string, unknown>) {
  const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(String) : [];
  if (!redirectUris.length || redirectUris.length > 10) throw invalid("redirect_uris obligatorio (máx. 10)");
  redirectUris.forEach(validateRedirectUri);
  const grantTypes = Array.isArray(body.grant_types) && body.grant_types.length ? body.grant_types.map(String) : ["authorization_code", "refresh_token"];
  for (const g of grantTypes) if (!["authorization_code", "refresh_token"].includes(g)) throw invalid(`grant_type no soportado: ${g}`);
  const responseTypes = Array.isArray(body.response_types) && body.response_types.length ? body.response_types.map(String) : ["code"];
  for (const r of responseTypes) if (r !== "code") throw invalid(`response_type no soportado: ${r}`);
  const method = typeof body.token_endpoint_auth_method === "string" ? body.token_endpoint_auth_method : "none";
  if (!["none", "client_secret_post", "client_secret_basic"].includes(method))
    throw invalid(`token_endpoint_auth_method no soportado: ${method}`);
  if (body.scope !== undefined) parseScopes(String(body.scope));
  const clientId = `kantado_${randomBytes(18).toString("base64url")}`;
  const secret = method === "none" ? undefined : randomToken("secret");
  const client: OAuthClient = {
    clientId,
    clientName: cleanName(body.client_name),
    redirectUris,
    grantTypes,
    tokenEndpointAuthMethod: method as OAuthClient["tokenEndpointAuthMethod"],
    secretHash: secret ? sha256(secret) : undefined,
    source: "dynamic",
    createdAt: new Date().toISOString(),
  };
  await store.putClient(client);
  return {
    client_id: clientId,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: client.clientName,
    redirect_uris: redirectUris,
    grant_types: grantTypes,
    response_types: responseTypes,
    token_endpoint_auth_method: method,
    scope: OAUTH_SCOPES.join(" "),
  };
}

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal)$/i;
const PRIVATE_IP = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?|\[?fe80:|\[?fc|\[?fd)/i;
/** Client ID Metadata Document: el client_id es una URL HTTPS con el JSON del cliente. */
export async function resolveCimdClient(store: OAuthStore, clientId: string): Promise<OAuthClient> {
  let url: URL;
  try { url = new URL(clientId); } catch { throw invalid("client_id no válido"); }
  if (url.protocol !== "https:" || !url.pathname || url.pathname === "/") throw invalid("client_id CIMD debe ser URL HTTPS con ruta");
  if (url.username || url.password || (url.port && url.port !== "443")) throw invalid("client_id CIMD no válido");
  if (PRIVATE_HOST.test(url.hostname) || PRIVATE_IP.test(url.hostname)) throw invalid("client_id CIMD no puede apuntar a red privada");
  const cached = await store.getClient(clientId);
  if (cached?.source === "cimd" && cached.metadataFetchedAt && Date.now() - Date.parse(cached.metadataFetchedAt) < 3600_000) return cached;
  let doc: Record<string, unknown>;
  try {
    const res = await fetch(clientId, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(String(res.status));
    const text = await res.text();
    if (text.length > 64_000) throw new Error("demasiado grande");
    doc = JSON.parse(text) as Record<string, unknown>;
  } catch { throw invalid("No se pudo leer el documento de metadatos del cliente (CIMD)"); }
  if (doc.client_id !== clientId) throw invalid("El client_id del documento CIMD no coincide con su URL");
  const redirectUris = Array.isArray(doc.redirect_uris) ? doc.redirect_uris.map(String) : [];
  if (!redirectUris.length || redirectUris.length > 10) throw invalid("CIMD sin redirect_uris válidas");
  redirectUris.forEach(validateRedirectUri);
  const client: OAuthClient = {
    clientId,
    clientName: cleanName(doc.client_name),
    redirectUris,
    grantTypes: ["authorization_code", "refresh_token"],
    tokenEndpointAuthMethod: "none",
    source: "cimd",
    createdAt: cached?.createdAt ?? new Date().toISOString(),
    metadataFetchedAt: new Date().toISOString(),
  };
  await store.putClient(client);
  return client;
}

export async function resolveClient(store: OAuthStore, clientId: string): Promise<OAuthClient> {
  if (!clientId) throw invalid("Falta client_id");
  if (clientId.startsWith("https://")) return resolveCimdClient(store, clientId);
  const client = await store.getClient(clientId);
  if (!client) throw new OAuthError("invalid_client", "Cliente no registrado", 401);
  return client;
}

export function authenticateClient(client: OAuthClient, params: URLSearchParams, authHeader: string | null) {
  if (client.tokenEndpointAuthMethod === "none") return; // cliente público + PKCE
  let givenId = params.get("client_id") || "";
  let givenSecret = params.get("client_secret") || "";
  if (authHeader?.startsWith("Basic ")) {
    const decoded = Buffer.from(authHeader.slice(6), "base64").toString();
    const sep = decoded.indexOf(":");
    if (sep > 0) { givenId = decodeURIComponent(decoded.slice(0, sep)); givenSecret = decodeURIComponent(decoded.slice(sep + 1)); }
  }
  if (givenId !== client.clientId || !givenSecret || !client.secretHash || !safeEqual(sha256(givenSecret), client.secretHash))
    throw new OAuthError("invalid_client", "Autenticación del cliente no válida", 401);
}

// ---------- autorización ----------
export interface AuthorizeParams {
  clientId: string; redirectUri: string; responseType: string; scope: string;
  state?: string; codeChallenge: string; codeChallengeMethod: string; resource?: string;
}
export async function validateAuthorize(store: OAuthStore, p: AuthorizeParams, origin: string) {
  const client = await resolveClient(store, p.clientId);
  if (!p.redirectUri || !client.redirectUris.includes(p.redirectUri))
    throw invalid("redirect_uri no registrada para este cliente");
  if (p.responseType !== "code") throw new OAuthError("unsupported_response_type", "Solo response_type=code");
  if (!p.codeChallenge || p.codeChallengeMethod !== "S256")
    throw invalid("PKCE obligatorio con code_challenge_method=S256");
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(p.codeChallenge)) throw invalid("code_challenge no válido");
  const scopes = parseScopes(p.scope);
  const resource = p.resource || mcpResource(origin);
  if (resource !== mcpResource(origin)) throw new OAuthError("invalid_target", "resource debe ser el MCP de gerente de KANTADO");
  return { client, scopes, resource };
}

export async function issueCode(store: OAuthStore, input: {
  client: OAuthClient; user: User; scopes: string[]; redirectUri: string; codeChallenge: string; resource: string;
}): Promise<string> {
  const code = randomToken("code");
  await store.putCode({
    codeHash: sha256(code), clientId: input.client.clientId, userId: input.user.id,
    tenantId: input.user.tenantId, localId: input.user.localId, scopes: input.scopes,
    redirectUri: input.redirectUri, codeChallenge: input.codeChallenge, resource: input.resource,
    expiresAt: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
  });
  return code;
}

async function issueTokens(store: OAuthStore, base: {
  clientId: string; userId: string; tenantId: string; localId: string; scopes: string[]; resource: string; familyId?: string;
}) {
  const familyId = base.familyId ?? crypto.randomUUID();
  const access = randomToken("at");
  await store.putToken({
    tokenHash: sha256(access), kind: "access", familyId, clientId: base.clientId, userId: base.userId,
    tenantId: base.tenantId, localId: base.localId, scopes: base.scopes, resource: base.resource,
    expiresAt: new Date(Date.now() + ACCESS_TTL_SECONDS * 1000).toISOString(),
  });
  let refresh: string | undefined;
  if (base.scopes.includes("offline_access")) {
    refresh = randomToken("rt");
    await store.putToken({
      tokenHash: sha256(refresh), kind: "refresh", familyId, clientId: base.clientId, userId: base.userId,
      tenantId: base.tenantId, localId: base.localId, scopes: base.scopes, resource: base.resource,
      expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000).toISOString(),
    });
  }
  return {
    access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_SECONDS,
    scope: base.scopes.join(" "), ...(refresh ? { refresh_token: refresh } : {}),
  };
}

export async function exchangeCode(store: OAuthStore, params: URLSearchParams, authHeader: string | null, origin: string) {
  const code = params.get("code") || "";
  const clientId = params.get("client_id") || basicClientId(authHeader);
  const client = await resolveClient(store, clientId);
  authenticateClient(client, params, authHeader);
  if (!code) throw invalid("Falta code");
  const record = await store.consumeCode(sha256(code));
  if (!record) throw new OAuthError("invalid_grant", "Código no válido, caducado o ya usado");
  if (record.expiresAt < new Date().toISOString()) throw new OAuthError("invalid_grant", "Código caducado");
  if (record.clientId !== client.clientId) throw new OAuthError("invalid_grant", "El código es de otro cliente");
  if ((params.get("redirect_uri") || "") !== record.redirectUri)
    throw new OAuthError("invalid_grant", "redirect_uri no coincide con la autorización");
  const verifier = params.get("code_verifier") || "";
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier) || !safeEqual(pkceChallenge(verifier), record.codeChallenge))
    throw new OAuthError("invalid_grant", "code_verifier PKCE no válido");
  const resource = params.get("resource") || record.resource;
  if (resource !== record.resource || resource !== mcpResource(origin))
    throw new OAuthError("invalid_target", "resource no coincide");
  return {
    tokens: await issueTokens(store, record),
    identity: { userId: record.userId, tenantId: record.tenantId, localId: record.localId, clientId: record.clientId, scopes: record.scopes },
  };
}

export async function exchangeRefresh(store: OAuthStore, params: URLSearchParams, authHeader: string | null, origin: string) {
  const presented = params.get("refresh_token") || "";
  const clientId = params.get("client_id") || basicClientId(authHeader);
  const client = await resolveClient(store, clientId);
  authenticateClient(client, params, authHeader);
  if (!presented) throw invalid("Falta refresh_token");
  const hash = sha256(presented);
  const existing = await store.getToken(hash);
  if (!existing || existing.kind !== "refresh") throw new OAuthError("invalid_grant", "Refresh token no válido");
  if (existing.clientId !== client.clientId) throw new OAuthError("invalid_grant", "El refresh token es de otro cliente");
  if (existing.replacedByHash || existing.revokedAt) {
    // Reuso de un refresh ya rotado/revocado = posible robo: fuera toda la familia.
    await store.revokeFamily(existing.familyId);
    throw new OAuthError("invalid_grant", "Refresh token reutilizado: conexión revocada por seguridad");
  }
  if (existing.expiresAt < new Date().toISOString()) throw new OAuthError("invalid_grant", "Refresh token caducado");
  const resource = params.get("resource") || existing.resource;
  if (resource !== existing.resource || resource !== mcpResource(origin))
    throw new OAuthError("invalid_target", "resource no coincide");
  let scopes = existing.scopes;
  if (params.get("scope")) {
    scopes = parseScopes(params.get("scope"));
    for (const s of scopes) if (!existing.scopes.includes(s)) throw new OAuthError("invalid_scope", "No se puede ampliar el scope al refrescar");
    if (!scopes.includes("offline_access")) scopes = [...scopes, "offline_access"];
  }
  // Rotación: el nuevo refresh se crea y el viejo queda marcado; si otro ganó la
  // carrera, revocamos la familia (reuso) y rechazamos.
  const nextRefresh = randomToken("rt");
  const rotated = await store.rotateRefresh(hash, sha256(nextRefresh));
  if (!rotated) {
    await store.revokeFamily(existing.familyId);
    throw new OAuthError("invalid_grant", "Refresh token reutilizado: conexión revocada por seguridad");
  }
  const access = randomToken("at");
  await store.putToken({
    tokenHash: sha256(access), kind: "access", familyId: existing.familyId, clientId: existing.clientId,
    userId: existing.userId, tenantId: existing.tenantId, localId: existing.localId, scopes,
    resource: existing.resource, expiresAt: new Date(Date.now() + ACCESS_TTL_SECONDS * 1000).toISOString(),
  });
  await store.putToken({
    tokenHash: sha256(nextRefresh), kind: "refresh", familyId: existing.familyId, clientId: existing.clientId,
    userId: existing.userId, tenantId: existing.tenantId, localId: existing.localId, scopes,
    resource: existing.resource, expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000).toISOString(),
  });
  return {
    tokens: { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_SECONDS, scope: scopes.join(" "), refresh_token: nextRefresh },
    identity: { userId: existing.userId, tenantId: existing.tenantId, localId: existing.localId, clientId: existing.clientId, scopes },
  };
}

function basicClientId(authHeader: string | null): string {
  if (!authHeader?.startsWith("Basic ")) return "";
  const decoded = Buffer.from(authHeader.slice(6), "base64").toString();
  const sep = decoded.indexOf(":");
  return sep > 0 ? decodeURIComponent(decoded.slice(0, sep)) : "";
}

export async function revoke(store: OAuthStore, params: URLSearchParams, authHeader: string | null) {
  const presented = params.get("token") || "";
  if (!presented) return null;
  const record = await store.getToken(sha256(presented));
  if (!record) return null;
  const clientId = params.get("client_id") || basicClientId(authHeader);
  if (clientId) {
    const client = await resolveClient(store, clientId).catch(() => null);
    if (client) authenticateClient(client, params, authHeader);
    if (record.clientId !== clientId) return null;
  }
  if (record.kind === "refresh") await store.revokeFamily(record.familyId);
  else await store.revokeToken(record.tokenHash);
  return record;
}

export async function validateAccessToken(store: OAuthStore, presented: string, origin: string): Promise<OAuthToken | null> {
  if (!presented.startsWith("at_")) return null;
  const record = await store.getToken(sha256(presented));
  if (!record || record.kind !== "access" || record.revokedAt) return null;
  if (record.expiresAt < new Date().toISOString()) return null;
  if (record.resource !== mcpResource(origin)) return null;
  return record;
}

// ---------- metadatos de descubrimiento ----------
export function protectedResourceMetadata(origin: string) {
  return {
    resource: mcpResource(origin),
    authorization_servers: [origin],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ["header"],
    resource_name: "KANTADO MCP de gerente",
    resource_documentation: `${origin}/oauth/documentacion`,
  };
}
export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    revocation_endpoint: `${origin}/oauth/revoke`,
    introspection_endpoint: `${origin}/oauth/introspect`,
    userinfo_endpoint: `${origin}/oauth/userinfo`,
    scopes_supported: [...OAUTH_SCOPES],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    revocation_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    introspection_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${origin}/oauth/documentacion`,
    ui_locales_supported: ["es-ES"],
  };
}

export function oauthErrorResponse(e: unknown) {
  if (e instanceof OAuthError)
    return Response.json({ error: e.error, error_description: e.description }, { status: e.status, headers: { "cache-control": "no-store" } });
  console.error("KANTADO OAuth error", e);
  return Response.json({ error: "server_error", error_description: "Error interno" }, { status: 500, headers: { "cache-control": "no-store" } });
}
export const noStoreJson = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", pragma: "no-cache" } });

// Límite simple por IP para login/registro/token (memoria por instancia).
const hits = new Map<string, { count: number; resetAt: number }>();
export function rateLimited(key: string, max = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) { hits.set(key, { count: 1, resetAt: now + windowMs }); return false; }
  entry.count += 1;
  return entry.count > max;
}
export const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
