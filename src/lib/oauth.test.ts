import { describe, expect, it } from "vitest";
import { MemoryStore, seedUsers } from "./domain";
import { handleManagerMcp } from "./mcp-gerente";
import {
  authorizationServerMetadata, exchangeCode, exchangeRefresh, issueCode, MemoryOAuthStore,
  pkceChallenge, protectedResourceMetadata, registerClient, revoke, validateAccessToken,
  validateAuthorize, validateRedirectUri,
} from "./oauth";

const ORIGIN = "https://kantado.vercel.app";
const gerente = seedUsers.find((u) => u.id === "gerente-demo")!;
const verifier = "verificador-pkce-de-prueba-con-longitud-suficiente-1234567890";

async function registered(store: MemoryOAuthStore, method = "none") {
  return registerClient(store, {
    client_name: "Muse prueba",
    redirect_uris: ["https://claude.example/callback"],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: method,
  });
}
async function authorizedCode(store: MemoryOAuthStore, clientId: string, scopes = ["kantado:consultar", "kantado:carta", "offline_access"]) {
  const { client, resource } = await validateAuthorize(store, {
    clientId, redirectUri: "https://claude.example/callback", responseType: "code",
    scope: scopes.join(" "), codeChallenge: pkceChallenge(verifier), codeChallengeMethod: "S256",
    resource: `${ORIGIN}/api/mcp/gerente`,
  }, ORIGIN);
  return issueCode(store, { client, user: gerente, scopes, redirectUri: "https://claude.example/callback", codeChallenge: pkceChallenge(verifier), resource });
}
const tokenParams = (extra: Record<string, string>) => new URLSearchParams({
  redirect_uri: "https://claude.example/callback", code_verifier: verifier,
  resource: `${ORIGIN}/api/mcp/gerente`, ...extra,
});

describe("OAuth 2.1 MCP gerente", () => {
  it("descubrimiento RFC 9728 + RFC 8414 con PKCE S256 y CIMD", () => {
    const pr = protectedResourceMetadata(ORIGIN);
    expect(pr.resource).toBe(`${ORIGIN}/api/mcp/gerente`);
    expect(pr.authorization_servers).toEqual([ORIGIN]);
    const as = authorizationServerMetadata(ORIGIN);
    expect(as.code_challenge_methods_supported).toEqual(["S256"]);
    expect(as.client_id_metadata_document_supported).toBe(true);
    expect(as.registration_endpoint).toBe(`${ORIGIN}/oauth/register`);
    expect(as.grant_types_supported).toEqual(["authorization_code", "refresh_token"]);
  });

  it("registro dinámico valida redirect HTTPS y rechaza http público/fragmento", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store);
    expect(client.client_id).toMatch(/^kantado_/);
    expect(client.client_secret).toBeUndefined();
    expect(() => validateRedirectUri("http://evil.example/cb")).toThrow();
    expect(() => validateRedirectUri("https://ok.example/cb#frag")).toThrow();
    expect(validateRedirectUri("http://localhost:3000/cb")).toContain("localhost");
    await expect(registerClient(store, { redirect_uris: ["https://ok.example/cb"], grant_types: ["password"] })).rejects.toThrow();
  });

  it("flujo completo: código PKCE → access+refresh → MCP con scopes", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store);
    const code = await authorizedCode(store, client.client_id);
    const { tokens, identity } = await exchangeCode(store, tokenParams({ code, client_id: client.client_id }), null, ORIGIN);
    expect(tokens.access_token).toMatch(/^at_/);
    expect(tokens.refresh_token).toMatch(/^rt_/);
    expect(tokens.expires_in).toBe(900);
    expect(identity).toMatchObject({ userId: "gerente-demo", tenantId: "tenant-demo", localId: "local-centro" });
    const record = await validateAccessToken(store, tokens.access_token, ORIGIN);
    expect(record?.scopes).toContain("kantado:carta");
    // Solo se guarda el hash, nunca el token en claro.
    expect([...store.tokens.keys()].join()).not.toContain(tokens.access_token);
    const mcp = new MemoryStore();
    const list = await handleManagerMcp(mcp, gerente, { jsonrpc: "2.0", id: 1, method: "tools/list" }, record!.scopes);
    expect((list as { result: { tools: unknown[] } }).result.tools).toHaveLength(10);
  });

  it("código de un solo uso y verifier PKCE obligatorio", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store);
    const code = await authorizedCode(store, client.client_id);
    await expect(exchangeCode(store, tokenParams({ code, client_id: client.client_id, code_verifier: "otro-verificador-distinto-con-longitud-suficiente-12345" }), null, ORIGIN)).rejects.toThrow(/PKCE/);
    const code2 = await authorizedCode(store, client.client_id);
    await exchangeCode(store, tokenParams({ code: code2, client_id: client.client_id }), null, ORIGIN);
    await expect(exchangeCode(store, tokenParams({ code: code2, client_id: client.client_id }), null, ORIGIN)).rejects.toThrow(/ya usado|no válido/);
  });

  it("sin PKCE, redirect no registrada, scope inventado o resource ajeno: rechazado", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store);
    const base = {
      clientId: client.client_id, redirectUri: "https://claude.example/callback", responseType: "code",
      scope: "kantado:consultar", codeChallenge: pkceChallenge(verifier), codeChallengeMethod: "S256",
    };
    await expect(validateAuthorize(store, { ...base, codeChallenge: "", codeChallengeMethod: "" }, ORIGIN)).rejects.toThrow(/PKCE/);
    await expect(validateAuthorize(store, { ...base, redirectUri: "https://evil.example/cb" }, ORIGIN)).rejects.toThrow(/redirect_uri/);
    await expect(validateAuthorize(store, { ...base, scope: "kantado:admin" }, ORIGIN)).rejects.toThrow(/Scope/);
    await expect(validateAuthorize(store, { ...base, resource: "https://otro.example/mcp" }, ORIGIN)).rejects.toThrow(/resource/);
  });

  it("refresh rota, reuso revoca la familia y revocación corta el acceso", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store);
    const code = await authorizedCode(store, client.client_id);
    const first = await exchangeCode(store, tokenParams({ code, client_id: client.client_id }), null, ORIGIN);
    const second = await exchangeRefresh(store, new URLSearchParams({
      refresh_token: first.tokens.refresh_token!, client_id: client.client_id, resource: `${ORIGIN}/api/mcp/gerente`,
    }), null, ORIGIN);
    expect(second.tokens.refresh_token).not.toBe(first.tokens.refresh_token);
    expect(await validateAccessToken(store, second.tokens.access_token, ORIGIN)).not.toBeNull();
    // Reusar el refresh viejo = robo: familia revocada, ni el nuevo vale.
    await expect(exchangeRefresh(store, new URLSearchParams({
      refresh_token: first.tokens.refresh_token!, client_id: client.client_id,
    }), null, ORIGIN)).rejects.toThrow(/reutilizado/);
    expect(await validateAccessToken(store, second.tokens.access_token, ORIGIN)).toBeNull();

    const code2 = await authorizedCode(store, client.client_id);
    const third = await exchangeCode(store, tokenParams({ code: code2, client_id: client.client_id }), null, ORIGIN);
    await revoke(store, new URLSearchParams({ token: third.tokens.refresh_token!, client_id: client.client_id }), null);
    expect(await validateAccessToken(store, third.tokens.access_token, ORIGIN)).toBeNull();
  });

  it("scope solo consultar: tools/list recortado y carta denegada", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store);
    const code = await authorizedCode(store, client.client_id, ["kantado:consultar"]);
    const { tokens } = await exchangeCode(store, tokenParams({ code, client_id: client.client_id }), null, ORIGIN);
    expect(tokens.refresh_token).toBeUndefined();
    const mcp = new MemoryStore();
    const list = await handleManagerMcp(mcp, gerente, { jsonrpc: "2.0", id: 1, method: "tools/list" }, ["kantado:consultar"]);
    expect((list as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name)).not.toContain("proponer_cambio_carta");
    const call = await handleManagerMcp(mcp, gerente, {
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "proponer_cambio_carta", arguments: { itemId: "burger", precioCentimos: 945, motivo: "prueba" } },
    }, ["kantado:consultar"]);
    expect(JSON.stringify(call)).toContain("kantado:carta");
  });

  it("cliente confidencial exige secreto en token", async () => {
    const store = new MemoryOAuthStore();
    const client = await registered(store, "client_secret_post");
    expect(client.client_secret).toBeTruthy();
    const code = await authorizedCode(store, client.client_id);
    await expect(exchangeCode(store, tokenParams({ code, client_id: client.client_id }), null, ORIGIN)).rejects.toThrow(/cliente/);
    const code2 = await authorizedCode(store, client.client_id);
    const ok = await exchangeCode(store, tokenParams({ code: code2, client_id: client.client_id, client_secret: client.client_secret! }), null, ORIGIN);
    expect(ok.tokens.access_token).toMatch(/^at_/);
  });
});
