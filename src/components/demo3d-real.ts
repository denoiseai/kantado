type RealActor = {
  id: number; channel: string; status: string;
  order?: { code: string };
  realOrderId?: string; realCode?: string; realStage?: number;
};
type RealLine = { itemId: string; qty: number; modifiers?: { remove: string[] } };

export async function createSimulationOrder(actor: RealActor, lines: RealLine[]) {
  const response = await fetch("/api/simulation", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "create-order",
      clientOrderId: `sim3d-${Date.now()}-${actor.id}-${Math.random().toString(36).slice(2, 8)}`,
      channel: actor.channel === "caja" ? "tpv" : "kiosko",
      lines,
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "No se pudo crear pedido real");
  actor.realOrderId = data.order.id;
  actor.realCode = data.order.pickupCode;
  actor.realStage = 0;
  return data.order as { id: string; pickupCode: string; ticketNumber: string };
}

async function advance(orderId: string, station: string) {
  await fetch("/api/simulation", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "advance", orderId, station }),
  }).catch(() => undefined);
}

export function syncSimulationActor(actor: RealActor, pushLog: (detail: string, type?: string) => void) {
  if (!actor.realOrderId) return;
  if ((actor.status === "montando" || actor.status === "listo") && (actor.realStage ?? 0) < 1) {
    actor.realStage = 1;
    void (async () => {
      for (const station of ["plancha", "frio", "fritura", "barra"]) {
        for (let i = 0; i < 2; i++) await advance(actor.realOrderId!, station);
      }
      pushLog(`Cocina real tenant simulación marca listo ${actor.realCode ?? actor.order?.code}`, "cocina");
    })();
  }
  if (actor.status === "entregado" && (actor.realStage ?? 0) < 2) {
    actor.realStage = 2;
    void advance(actor.realOrderId, "pase")
      .then(() => pushLog(`Pase real tenant simulación entrega ${actor.realCode ?? actor.order?.code}`, "clientes-pedidos"));
  }
}
