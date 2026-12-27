import { timingSafeEqual } from "node:crypto";
import { handleManagerMcp, type JsonRpcRequest } from "@/lib/mcp-gerente";
import { store } from "@/lib/server";
import { requireManager } from "@/lib/domain";

export const dynamic = "force-dynamic";

/**
 * MCP de gerente remoto: POST JSON-RPC (Streamable HTTP sin SSE).
 * Llave por persona/tenant/local en `KANTADO_MCP_GERENTE_KEY` (secreta en
 * Vercel, nunca en repo ni chat), ligada a `KANTADO_MCP_GERENTE_USER_ID`
 * (por defecto el gerente demo). Sin llave configurada, cerrado.
 * Para conector oficial de Muse hará falta OAuth 2.1 + revisión de Meta;
 * este endpoint ya es el servidor MCP al que se conectará.
 */
function keyOk(req: Request): boolean {
  const expected = process.env.KANTADO_MCP_GERENTE_KEY;
  if (!expected) return false;
  const auth = req.headers.get("authorization") || "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const a = Buffer.from(given); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!keyOk(req)) {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Llave de gerente no válida" } },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    );
  }
  const userId = process.env.KANTADO_MCP_GERENTE_USER_ID || "gerente-demo";
  const user = await store().userById(userId);
  if (!user) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Gerente de la llave no existe" } }, { status: 401 });
  try { requireManager(user); } catch (e) {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: e instanceof Error ? e.message : "Sin permiso" } }, { status: 403 });
  }
  let body: JsonRpcRequest;
  try { body = await req.json(); } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON no válido" } }, { status: 400 });
  }
  const response = await handleManagerMcp(store(), user, body);
  if (!response) return new Response(null, { status: 202 });
  return Response.json(response);
}

export async function GET() {
  return Response.json(
    { nombre: "KANTADO MCP de gerente", transporte: "Streamable HTTP, POST JSON-RPC 2.0", auth: "Authorization: Bearer <llave de gerente>", metodos: ["initialize", "ping", "tools/list", "tools/call"] },
    { status: 405, headers: { Allow: "POST" } },
  );
}
