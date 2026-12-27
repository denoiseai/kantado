import { formatMoney, publicUser, requireManager, type Store, type User } from "./domain";

/**
 * MCP de gerente (remoto, Streamable HTTP / JSON-RPC 2.0).
 * Separado del MCP de desarrollo/QA y del de cliente/empleado.
 * Identidad: la llave actúa como una persona concreta (dueño/gerente) de un
 * tenant/local; el tenant sale de esa identidad, nunca de los argumentos.
 * Niveles: consultar (libre para el rol, con auditoría), proponer (borrador,
 * no aplica nada) y cambiar (solo confirmar una propuesta con CONFIRMO).
 */
export const MCP_PROTOCOLS = ["2025-03-26", "2024-11-05"];

const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = [], readOnly = true) => ({
  name, description,
  inputSchema: { type: "object", properties, required, additionalProperties: false },
  annotations: { readOnlyHint: readOnly, destructiveHint: false, openWorldHint: false },
});

export const MANAGER_TOOLS = [
  tool("ventas_resumen", "Ventas de un día (Europe/Madrid): pedidos, total, ticket medio, IVA incluido, descuentos, por canal/pago/estado y platos más vendidos. Sin fecha, hoy.", { fecha: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Día AAAA-MM-DD" } }),
  tool("pedidos_listar", "Últimos pedidos del local con código de recogida, estado, líneas y total en céntimos.", { limite: { type: "integer", minimum: 1, maximum: 50 }, estado: { type: "string", enum: ["recibido", "preparando", "listo", "entregado"] } }),
  tool("carta_consultar", "Carta del local con precio en céntimos, alérgenos, estación y disponibilidad real por stock (86).", {}),
  tool("stock_consultar", "Ingredientes con stock y mínimo. Con soloBajoMinimo=true, solo los que hay que reponer.", { soloBajoMinimo: { type: "boolean" } }),
  tool("personal_consultar", "Personal del local: turnos de hoy, quién está ahora y en qué estación. Solo gerente/dueño ve correos y coste por hora.", {}),
  tool("caja_consultar", "Caja ciega: si hay caja abierta, fondo y hora de apertura (nunca lo esperado antes de cerrar), y últimos cierres con diferencia.", {}),
  tool("auditoria_consultar", "Últimos registros de auditoría del local: descuentos, stock, caja y cambios por MCP.", { limite: { type: "integer", minimum: 1, maximum: 50 } }),
  tool("proponer_cambio_carta", "PROPONE cambiar precio (céntimos enteros) y/o disponibilidad de un plato. No aplica nada: crea una propuesta pendiente 24 h con valor anterior y nuevo. Enseña el cambio al gerente y, solo si dice que sí, llama a confirmar_cambio_carta.", { itemId: { type: "string" }, precioCentimos: { type: "integer", minimum: 0 }, disponible: { type: "boolean" }, motivo: { type: "string" } }, ["itemId", "motivo"], false),
  tool("confirmar_cambio_carta", "Aplica una propuesta pendiente. Solo tras confirmación explícita del gerente enseñándole antes valor anterior y nuevo; confirmacion debe ser exactamente CONFIRMO.", { propuestaId: { type: "string" }, confirmacion: { type: "string", const: "CONFIRMO" } }, ["propuestaId", "confirmacion"], false),
  tool("rechazar_cambio_carta", "Rechaza una propuesta pendiente sin tocar la carta.", { propuestaId: { type: "string" } }, ["propuestaId"], false),
];

type Args = Record<string, unknown>;
const str = (a: Args, k: string) => (typeof a[k] === "string" ? (a[k] as string) : undefined);
const int = (a: Args, k: string) => (typeof a[k] === "number" && Number.isInteger(a[k]) ? (a[k] as number) : undefined);

export const TOOL_SCOPES: Record<string, string> = {
  ventas_resumen: "kantado:consultar", pedidos_listar: "kantado:consultar", carta_consultar: "kantado:consultar",
  stock_consultar: "kantado:consultar", personal_consultar: "kantado:consultar", caja_consultar: "kantado:consultar",
  auditoria_consultar: "kantado:consultar", proponer_cambio_carta: "kantado:carta",
  confirmar_cambio_carta: "kantado:carta", rechazar_cambio_carta: "kantado:carta",
};
async function callTool(store: Store, user: User, name: string, args: Args, scopes?: string[]): Promise<unknown> {
  requireManager(user);
  const needed = TOOL_SCOPES[name];
  if (scopes && needed && !scopes.includes(needed))
    throw new Error(`Falta el scope ${needed} para ${name}: vuelve a autorizar la conexión con ese permiso`);
  switch (name) {
    case "ventas_resumen": {
      const r = await store.salesSummary(user, str(args, "fecha"));
      await store.recordAudit(user, "mcp_consulta", `ventas_resumen ${r.fecha}: ${r.pedidos} pedidos, ${r.totalCentimos} céntimos`);
      return r;
    }
    case "pedidos_listar": {
      const limite = Math.min(int(args, "limite") ?? 10, 50);
      const estado = str(args, "estado");
      const orders = (await store.orders(user)).filter((o) => !estado || o.status === estado).slice(0, limite);
      return { pedidos: orders.map((o) => ({ id: o.id, codigoRecogida: o.pickupCode, ticket: o.ticketNumber, canal: o.channel, estado: o.status, creado: o.createdAt, lineas: o.lines.map((l) => ({ plato: l.nameEs, cantidad: l.qty, estacion: l.station, estado: l.status, modificadores: l.modifierLabels ?? [] })), totalCentimos: o.totalCents, total: formatMoney(o.totalCents), pago: o.payment.method })) };
    }
    case "carta_consultar": {
      const menu = await store.menu(user);
      return { carta: menu.map((m) => ({ itemId: m.id, nombre: m.name.es, categoria: m.category, subcategoria: m.subcategory, estacion: m.station, precioCentimos: m.priceCents, precio: formatMoney(m.priceCents), disponible: m.available, alergenos: m.allergens })) };
    }
    case "stock_consultar": {
      const { ingredients } = await store.inventory(user);
      const list = ingredients.filter((i) => !args.soloBajoMinimo || i.stockMilli <= i.minMilli);
      return { ingredientes: list.map((i) => ({ ingredientId: i.id, nombre: i.name, unidad: i.unit, stock: i.stockMilli / 1000, minimo: i.minMilli / 1000, bajoMinimo: i.stockMilli <= i.minMilli })) };
    }
    case "personal_consultar": {
      const staff = await store.staff(user);
      await store.recordAudit(user, "mcp_consulta", "personal_consultar");
      return { ahora: staff.now, turnos: staff.shifts, empleados: staff.employees.map((e) => ({ id: e.id, nombre: e.name, rol: e.role, estacion: e.station })) };
    }
    case "caja_consultar": {
      const cash = await store.cash(user);
      await store.recordAudit(user, "mcp_consulta", "caja_consultar");
      return { abierta: cash.open, ultimosCierres: cash.closed.map((c) => ({ abierta: c.openedAt, cerrada: c.closedAt, fondoCentimos: c.floatCents, contadoCentimos: c.countedCents, esperadoCentimos: c.expectedCents, diferenciaCentimos: c.differenceCents })) };
    }
    case "auditoria_consultar": {
      const limite = Math.min(int(args, "limite") ?? 20, 50);
      return { auditoria: (await store.audits(user)).slice(0, limite) };
    }
    case "proponer_cambio_carta": {
      const p = await store.proposeMenuChange(user, { itemId: str(args, "itemId") ?? "", priceCents: int(args, "precioCentimos"), available: typeof args.disponible === "boolean" ? args.disponible : undefined, reason: str(args, "motivo") ?? "" });
      return { propuesta: p, aviso: `Sin aplicar. Enseña al gerente: ${p.itemName} precio ${formatMoney(p.oldPriceCents)}→${formatMoney(p.newPriceCents ?? p.oldPriceCents)}, disponible ${p.oldAvailable}→${p.newAvailable ?? p.oldAvailable}. Solo si confirma, llama a confirmar_cambio_carta con propuestaId y confirmacion CONFIRMO.` };
    }
    case "confirmar_cambio_carta": {
      const p = await store.confirmMenuChange(user, str(args, "propuestaId") ?? "", str(args, "confirmacion") ?? "");
      return { propuesta: p, aplicado: true };
    }
    case "rechazar_cambio_carta": {
      const p = await store.rejectMenuChange(user, str(args, "propuestaId") ?? "");
      return { propuesta: p, aplicado: false };
    }
    default:
      throw new Error(`Herramienta no existe en el MCP de gerente: ${name}`);
  }
}

export interface JsonRpcRequest { jsonrpc?: string; id?: string | number | null; method?: string; params?: Args }

/** Devuelve la respuesta JSON-RPC, o null para notificaciones. */
export async function handleManagerMcp(store: Store, user: User, body: JsonRpcRequest, scopes?: string[]) {
  const id = body.id ?? null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (!body.method) return err(-32600, "Falta method");
  if (body.method.startsWith("notifications/")) return null;
  try {
    requireManager(user);
    switch (body.method) {
      case "initialize": {
        const asked = str(body.params ?? {}, "protocolVersion");
        return ok({
          protocolVersion: asked && MCP_PROTOCOLS.includes(asked) ? asked : MCP_PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "kantado-gerente", version: "1.0.0" },
          instructions: `Eres el MCP de gerente de KANTADO para ${user.name} (${user.role}, local ${user.localId}). Consulta ventas, pedidos, carta, stock, personal y caja. Para cambiar precios o carta: primero proponer_cambio_carta, enseña valor anterior y nuevo al gerente, y solo con su sí explícito confirmar_cambio_carta con CONFIRMO. Dinero siempre en céntimos enteros.`,
        });
      }
      case "ping": return ok({});
      case "tools/list": return ok({ tools: scopes ? MANAGER_TOOLS.filter((t) => scopes.includes(TOOL_SCOPES[t.name])) : MANAGER_TOOLS });
      case "tools/call": {
        const name = str(body.params ?? {}, "name") ?? "";
        const args = (body.params?.arguments ?? {}) as Args;
        try {
          const result = await callTool(store, user, name, args, scopes);
          return ok({ content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result, isError: false });
        } catch (e) {
          return ok({ content: [{ type: "text", text: e instanceof Error ? e.message : "Error" }], isError: true });
        }
      }
      default: return err(-32601, `Método no soportado: ${body.method}`);
    }
  } catch (e) {
    return err(-32001, e instanceof Error ? e.message : "Sin permiso");
  }
}

export { publicUser };
