import { publicOrigin } from "@/lib/oauth";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const origin = publicOrigin(req);
  const body = `KANTADO — Conector MCP de gerente

Servidor MCP (Streamable HTTP): ${origin}/api/mcp/gerente
OAuth 2.1: authorization code + PKCE S256, registro dinámico RFC 7591 y
Client ID Metadata Documents, descubrimiento RFC 9728 + RFC 8414,
resource indicator RFC 8707, refresh rotado con detección de reuso,
revocación RFC 7009 e introspección RFC 7662.

Descubrimiento:
- ${origin}/.well-known/oauth-protected-resource
- ${origin}/.well-known/oauth-authorization-server

Scopes:
- kantado:consultar — ventas, pedidos, carta, stock, personal, caja, auditoría
- kantado:carta — proponer cambios de carta; aplicar solo con confirmación CONFIRMO
- offline_access — refresh token revocable

Seguridad: tokens opacos guardados hasheados, acceso de 15 minutos,
identidad por persona/tenant/local desde el token, auditoría de
autorizaciones, tokens, revocaciones y cambios. Cambiar precios o carta
sigue necesitando confirmación explícita del gerente.

Demo con restaurante ficticio y cobro simulado. Código abierto AGPL-3.0:
https://github.com/denoiseai/kantado (docs/conector-muse.md)
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
