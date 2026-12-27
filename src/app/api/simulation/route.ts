import { readSession, cookieFrom } from "@/lib/auth";
import { isDemoAdmin, isSimulationAdmin, SIM_TENANT_ID } from "@/lib/domain";
import { jsonError, store } from "@/lib/server";

export const dynamic = "force-dynamic";

const ITEM_MAP: Record<string, string> = {
  "menu-hamburguesa": "menu-clasico",
  hamburguesa: "burger",
  "menu-ensalada": "menu-ensalada",
  patatas: "patatas",
  croquetas: "croquetas",
  bebida: "refresco",
};

export async function GET() {
  try {
    return Response.json(await store().simulation());
  } catch (e) { return jsonError(e); }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action || "");
    if (action === "reset") {
      const userId = readSession(cookieFrom(req));
      const actor = userId ? await store().userById(userId) : null;
      if (!actor || (!isSimulationAdmin(actor) && !isDemoAdmin(actor))) {
        return Response.json({ error: "Entra como admin de simulación para reiniciar" }, { status: 401 });
      }
      return Response.json(await store().resetSimulation(actor));
    }
    if (action === "create-order") {
      const view = await store().simulation();
      if (view.active >= 14) throw new Error("Tenant simulación lleno: espera a que salgan pedidos");
      const clientOrderId = String(body.clientOrderId || "");
      if (!clientOrderId.startsWith("sim3d-") || clientOrderId.length > 90) throw new Error("clientOrderId de simulación no válido");
      const channel = body.channel === "tpv" ? "tpv" : "kiosko";
      const user = await store().userById(channel === "tpv" ? "caja-simulacion" : "quiosco-simulacion");
      if (!user || user.tenantId !== SIM_TENANT_ID) throw new Error("Tenant simulación no preparado");
      const rawLines = Array.isArray(body.lines) ? body.lines.slice(0, 12) : [];
      const lines = rawLines.map((line: { itemId?: string; qty?: number; modifiers?: unknown }) => {
        const itemId = ITEM_MAP[String(line.itemId || "")] || String(line.itemId || "");
        return { itemId, qty: Math.max(1, Math.min(6, Number(line.qty) || 1)), modifiers: line.modifiers };
      });
      if (!lines.length) throw new Error("Pedido de simulación vacío");
      const order = await store().createOrder(user, {
        clientOrderId,
        channel,
        paymentMethod: "tarjeta_simulada",
        lines,
      });
      return Response.json({ order, tenantId: SIM_TENANT_ID, simulation: true });
    }
    if (action === "confirm-task") {
      const user = await store().userById("admin-simulacion");
      if (!user || user.tenantId !== SIM_TENANT_ID) throw new Error("Tenant simulación no preparado");
      const status = body.status === "hecha" ? "hecha" : "en_curso";
      const task = await store().confirmPlanTask(user, String(body.taskId || ""), status, "Confirmada por la simulación 3D");
      if (task.tenantId !== SIM_TENANT_ID) throw new Error("Tarea fuera del tenant simulación");
      return Response.json({ task, tenantId: SIM_TENANT_ID, simulation: true });
    }
    if (action === "advance") {
      const user = await store().userById("cocina-simulacion");
      if (!user || user.tenantId !== SIM_TENANT_ID) throw new Error("Tenant simulación no preparado");
      const station = String(body.station || "");
      if (!["plancha", "frio", "fritura", "barra", "pase"].includes(station)) throw new Error("Estación no válida");
      const order = await store().advance(user, String(body.orderId || ""), station);
      if (order.tenantId !== SIM_TENANT_ID) throw new Error("Pedido fuera del tenant simulación");
      return Response.json({ order, tenantId: SIM_TENANT_ID, simulation: true });
    }
    throw new Error("Acción de simulación no válida");
  } catch (e) { return jsonError(e); }
}
