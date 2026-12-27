import { timingSafeEqual } from "node:crypto";
import { handleManagerMcp, type JsonRpcRequest } from "@/lib/mcp-gerente";
import { oauthStore, publicOrigin, validateAccessToken } from "@/lib/oauth";
import { store } from "@/lib/server";
import { requireManager, type User } from "@/lib/domain";

export const dynamic = "force-dynamic";

/**
 * MCP de gerente remoto: POST JSON-RPC (Streamable HTTP sin SSE).
 * Dos vías de entrada, misma identidad por persona/tenant/local:
 * 1. OAuth 2.1 (conector oficial de Muse): access token opaco corto con
 *    scopes, emitido en /oauth/authorize tras login y consentimiento.
 * 2. Llave Bearer demo `KANTADO_MCP_GERENTE_KEY` (secreta en Vercel) para
 *    clientes MCP que aceptan cabecera; actúa como el gerente demo.
 * Sin credencial válida: 401 con descubrimiento OAuth (RFC 9728).
 */
function demoKeyOk(given: string): boolean {
  const expected = process.env.KANTADO_MCP_GERENTE_KEY;
  if (!expected || !given) return false;
  const a = Buffer.from(given); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function authenticate(req: Request): Promise<{ user: User; scopes?: string[] } | null> {
  const auth = req.headers.get("authorization") || "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!given) return null;
  if (given.startsWith("at_")) {
    const record = await validateAccessToken(oauthStore(), given, publicOrigin(req));
    if (!record) return null;
    const user = await store().userById(record.userId);
    if (!user || user.tenantId !== record.tenantId || user.localId !== record.localId) return null;
    return { user, scopes: record.scopes };
  }
  if (demoKeyOk(given)) {
    const user = await store().userById(process.env.KANTADO_MCP_GERENTE_USER_ID || "gerente-demo");
    return user ? { user } : null;
  }
  return null;
}

const unauthorized = (req: Request, message = "Autoriza la conexión OAuth de KANTADO") =>
  Response.json(
    { jsonrpc: "2.0", id: null, error: { code: -32001, message } },
    {
      status: 401,
      headers: {
        "WWW-Authenticate": `Bearer resource_metadata="${publicOrigin(req)}/.well-known/oauth-protected-resource", scope="kantado:consultar kantado:carta offline_access"`,
      },
    },
  );

export async function POST(req: Request) {
  const identity = await authenticate(req);
  if (!identity) return unauthorized(req);
  try { requireManager(identity.user); } catch (e) {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: e instanceof Error ? e.message : "Sin permiso" } },
      { status: 403 },
    );
  }
  let body: JsonRpcRequest;
  try { body = await req.json(); } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON no válido" } }, { status: 400 });
  }
  const response = await handleManagerMcp(store(), identity.user, body, identity.scopes);
  if (!response) return new Response(null, { status: 202 });
  return Response.json(response);
}

export async function GET(req: Request) {
  return Response.json(
    {
      nombre: "KANTADO MCP de gerente",
      transporte: "Streamable HTTP, POST JSON-RPC 2.0",
      auth: "OAuth 2.1 (descubrimiento en /.well-known/oauth-protected-resource) o llave Bearer demo",
      metodos: ["initialize", "ping", "tools/list", "tools/call"],
      oauth: `${publicOrigin(req)}/.well-known/oauth-authorization-server`,
    },
    { status: 405, headers: { Allow: "POST" } },
  );
}
