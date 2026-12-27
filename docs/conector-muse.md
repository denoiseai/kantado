# Conector oficial de Muse — KANTADO MCP de gerente

Ángel (2026-12-27): «Termina el OAuth ahora» y «Para probarlo sin volvernos
locos que el admin pueda hacer de todo».

## Estado: OAuth 2.1 terminado y desplegado

Servidor MCP: `https://kantado.vercel.app/api/mcp/gerente` (Streamable HTTP,
JSON-RPC 2.0). Sin credencial responde `401` con
`WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource"`.

| Pieza | URL / detalle |
|---|---|
| Protected Resource Metadata (RFC 9728) | `/.well-known/oauth-protected-resource` y `/.well-known/oauth-protected-resource/api/mcp/gerente` |
| Authorization Server Metadata (RFC 8414) | `/.well-known/oauth-authorization-server` |
| Autorización | `/oauth/authorize` — login dueño/gerente existente + consentimiento claro en español, CSRF, `iss` en la respuesta |
| Token | `/oauth/token` — `authorization_code` + PKCE **S256 obligatorio**, `refresh_token` rotado |
| Registro de cliente | `/oauth/register` (RFC 7591, público con PKCE o confidencial con secreto) y **Client ID Metadata Documents** (`client_id_metadata_document_supported: true`) |
| Revocación / introspección / userinfo | `/oauth/revoke` (RFC 7009), `/oauth/introspect` (RFC 7662), `/oauth/userinfo` |
| Documentación pública | `/oauth/documentacion` |

Seguridad:

- Sin implicit, sin password grant, sin PKCE `plain`. Código de un solo uso
  (5 min, consumo atómico), atado a cliente, persona, tenant, local, scopes,
  `redirect_uri` exacta, challenge PKCE y `resource` (RFC 8707: el token solo
  vale para este MCP).
- Access token opaco de **15 minutos**; refresh de 30 días **rotado** en cada
  uso, con detección de reuso: reusar un refresh viejo revoca toda la familia.
- Tokens, códigos y secretos de cliente se guardan **hasheados** (SHA-256) en
  Mongo (`oauth_clients`, `oauth_codes`, `oauth_tokens`, con TTL). Nada en
  claro en base, repo ni chat.
- Scopes por persona/tenant/local — la identidad sale del token, nunca de
  argumentos: `kantado:consultar` (ventas, pedidos, carta, stock, personal,
  caja, auditoría), `kantado:carta` (proponer/confirmar/rechazar cambios,
  con `CONFIRMO` obligatorio) y `offline_access` (refresh). Sin scope de
  carta, `tools/list` ni enseña esas herramientas.
- Auditoría de autorización, emisión de token, revocación y cada cambio.
- La llave Bearer demo (`KANTADO_MCP_GERENTE_KEY`) sigue valiendo para
  clientes MCP que aceptan cabecera; OAuth es la vía del conector oficial.

## Admin demo para probar todo sin cambiar de usuario

Entra en https://kantado.vercel.app/login con:

- **Correo:** `admin@kantado.local`
- **Contraseña:** `kantado123`

Es el usuario `admin-demo`, rol dueño, **solo en el tenant demo ficticio**
(`tenant-demo`). Puede hacer de todo para probar: cliente en quiosco, TPV,
caja y arqueo, cocina por estaciones y pase, carta, stock/mermas, personal y
fichaje, auditoría y gerente por MCP/OAuth. No se salta confirmaciones de
dinero/precio (descuento con motivo, cambio de carta con `CONFIRMO`, efectivo
prohibido en quiosco) ni la auditoría. En producción real no existe usuario
admin semilla: permisos por rol como siempre, y `isDemoAdmin` exige
`id=admin-demo` + `tenantId=tenant-demo` + rol dueño.

## Paquete para revisión/publicación en Meta (paso externo)

Lo que Meta tiene que revisar es la ficha del conector; el servidor ya cumple
la parte técnica OAuth/MCP. Datos listos para pegar en el formulario:

- **Nombre:** KANTADO — Gerente de restaurante
- **Descripción corta:** Maneja tu restaurante hablando con Muse: ventas,
  pedidos, carta, stock, personal y caja. Cambios de precio solo con tu
  confirmación explícita.
- **URL del servidor MCP:** `https://kantado.vercel.app/api/mcp/gerente`
- **OAuth:** descubrimiento automático desde
  `https://kantado.vercel.app/.well-known/oauth-protected-resource`
  (registro dinámico y CIMD; sin client_id/secret manuales).
- **Scopes pedidos:** `kantado:consultar`, `kantado:carta`, `offline_access`
  (descripciones en la pantalla de consentimiento).
- **Herramientas:** `ventas_resumen`, `pedidos_listar`, `carta_consultar`,
  `stock_consultar`, `personal_consultar`, `caja_consultar`,
  `auditoria_consultar`, `proponer_cambio_carta`, `confirmar_cambio_carta`,
  `rechazar_cambio_carta` (detalle en `docs/mcp-gerente.md`).
- **Cuenta de prueba para revisión:** `admin@kantado.local` / `kantado123`
  (restaurante demo ficticio, cobro simulado, sin dinero real).
- **Documentación:** `https://kantado.vercel.app/oauth/documentacion`
- **Código:** open source AGPL-3.0, https://github.com/denoiseai/kantado

**Paso exacto que queda fuera de nuestro código:** enviar esta ficha a
revisión de Meta como conector oficial y esperar su aprobación; cuando Meta
lo publique, Ángel (y cada gerente) solo tendrá que autorizarlo en Muse con
su cuenta de KANTADO. Hasta esa aprobación, cualquier cliente MCP con OAuth
2.1/PKCE ya puede conectarse igual, y la llave Bearer demo sigue para
clientes con cabecera.

Antes de producción real con restaurantes de verdad: dominio propio HTTPS
(fijar `KANTADO_PUBLIC_URL`), política de privacidad y soporte publicados,
cuentas reales por gerente (fuera usuarios demo), y revisión de seguridad
externa. La demo actual es restaurante ficticio con cobro simulado.
