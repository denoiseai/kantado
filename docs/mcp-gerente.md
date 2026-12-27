# MCP de gerente KANTADO

Ángel (2026-12-27): «Conecta al mcp como gerente».

## Qué hay

Servidor MCP remoto de gerente dentro de la app Next.js, en nuestra nube:

- **URL demo:** `https://kantado.vercel.app/api/mcp/gerente`
- **Transporte:** Streamable HTTP, `POST` JSON-RPC 2.0 (`initialize`, `ping`, `tools/list`, `tools/call`). Sin SSE: cada llamada responde JSON.
- **Auth:** `Authorization: Bearer <llave>`. La llave vive solo como variable secreta `KANTADO_MCP_GERENTE_KEY` en Vercel (nunca en repo ni en chat) y actúa como una persona concreta: `KANTADO_MCP_GERENTE_USER_ID` (en la demo, el gerente demo). Tenant y local salen de esa identidad, nunca de lo que pida el modelo.
- Solo entran roles **dueño/gerente**. Sin llave o con llave mala: `401`.
- Separado del MCP de desarrollo/QA y del futuro MCP de cliente/empleado: credenciales y herramientas propias.

## Herramientas

Consultar (libre para el rol, consultas sensibles auditadas):

| Herramienta | Qué da |
|---|---|
| `ventas_resumen` | Ventas del día (Europe/Madrid): pedidos, total y ticket medio en céntimos, IVA incluido, descuentos, por canal/pago/estado, platos más vendidos |
| `pedidos_listar` | Últimos pedidos: código de recogida, estado, líneas, total |
| `carta_consultar` | Carta con precio en céntimos, alérgenos, estación y disponibilidad real por stock (86) |
| `stock_consultar` | Ingredientes, stock y mínimo; `soloBajoMinimo` para reponer |
| `personal_consultar` | Turnos de hoy, quién está ahora y en qué estación |
| `caja_consultar` | Caja ciega: abierta/fondo/hora y últimos cierres con diferencia. Nunca lo esperado antes de cerrar |
| `auditoria_consultar` | Últimos registros: descuentos, stock, caja, cambios por MCP |

Proponer / cambiar (confirmación explícita, arquitectura 19.7):

| Herramienta | Qué hace |
|---|---|
| `proponer_cambio_carta` | Crea propuesta pendiente 24 h (precio en céntimos y/o disponibilidad, motivo, valor anterior y nuevo). **No aplica nada** |
| `confirmar_cambio_carta` | Aplica la propuesta solo con `confirmacion: "CONFIRMO"`, tras enseñar el cambio al gerente y con su sí. Si la carta cambió desde la propuesta, rechaza y hay que proponer otra vez |
| `rechazar_cambio_carta` | Descarta la propuesta sin tocar la carta |

Todo cambio deja auditoría: quién, cuándo, valor anterior, valor nuevo y motivo. Dinero siempre en céntimos enteros.

## Cómo se conecta un cliente MCP

Cualquier cliente MCP remoto que acepte URL + cabecera Bearer:

```json
{
  "mcpServers": {
    "kantado-gerente": {
      "url": "https://kantado.vercel.app/api/mcp/gerente",
      "headers": { "Authorization": "Bearer <llave de gerente>" }
    }
  }
}
```

Ejemplo a mano:

```bash
curl -X POST https://kantado.vercel.app/api/mcp/gerente \
  -H 'content-type: application/json' \
  -H 'authorization: Bearer <llave de gerente>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ventas_resumen","arguments":{}}}'
```

## Conector oficial de Muse: qué falta

Para que Ángel lo conecte como conector oficial dentro de Muse hace falta, además de este servidor:

1. **OAuth 2.1** en el endpoint (descubrimiento `/.well-known/oauth-protected-resource`, servidor de autorización, registro de cliente, scopes por persona/tenant/local y revocación). Hoy la llave Bearer es para clientes MCP que aceptan cabecera; Muse como conector pide OAuth.
2. **Revisión/publicación en Meta** del conector, con su ficha y permisos.
3. Llaves por persona reales (cada gerente la suya, revocable) en vez de la única llave demo.

El paso de Ángel en ese momento será autorizar el conector en Muse con su cuenta; el servidor MCP al que se conectará ya es este.

## Límites honestos

- Demo con restaurante ficticio y cobro simulado; ventas de la demo, no dinero real.
- Una llave = un gerente de un local. Cadena con varios locales: llave por persona/local o scopes por local, pendiente.
- Cambios solo de carta (precio/disponibilidad). Personal, dinero y fiscal por MCP quedan fuera hasta diseñarlos con la misma confirmación.
