import { describe, expect, it } from "vitest";
import { MemoryStore } from "./domain";
import { handleManagerMcp, MANAGER_TOOLS } from "./mcp-gerente";

async function setup() {
  const s = new MemoryStore();
  const gerente = (await s.userById("gerente-demo"))!;
  const caja = (await s.userById("caja-demo"))!;
  const quiosco = (await s.userById("quiosco-demo"))!;
  await s.createOrder(quiosco, { clientOrderId: "mcp-1", channel: "kiosko", paymentMethod: "tarjeta_simulada", lines: [{ itemId: "burger", qty: 2 }] });
  return { s, gerente, caja };
}
const call = (s: MemoryStore, u: never, name: string, args: Record<string, unknown> = {}) =>
  handleManagerMcp(s, u, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) as Promise<{ result: { isError: boolean; structuredContent?: Record<string, never>; content: { text: string }[] } }>;

describe("MCP de gerente", () => {
  it("initialize y tools/list con consultar/proponer/cambiar", async () => {
    const { s, gerente } = await setup();
    const init = await handleManagerMcp(s, gerente, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }) as { result: { protocolVersion: string; serverInfo: { name: string } } };
    expect(init.result.protocolVersion).toBe("2025-03-26");
    expect(init.result.serverInfo.name).toBe("kantado-gerente");
    expect(MANAGER_TOOLS.map((t) => t.name)).toEqual(expect.arrayContaining(["ventas_resumen", "pedidos_listar", "stock_consultar", "personal_consultar", "caja_consultar", "proponer_cambio_carta", "confirmar_cambio_carta"]));
    expect(await handleManagerMcp(s, gerente, { jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
  });
  it("consulta ventas/pedidos/stock/personal/caja solo de su local y audita", async () => {
    const { s, gerente } = await setup();
    const ventas = await call(s, gerente as never, "ventas_resumen");
    expect(ventas.result.isError).toBe(false);
    expect(ventas.result.structuredContent).toMatchObject({ pedidos: 1, totalCentimos: 1790 });
    const pedidos = await call(s, gerente as never, "pedidos_listar");
    expect(JSON.stringify(pedidos.result.structuredContent)).toContain("Hamburguesa KANTADO");
    expect(JSON.stringify(pedidos.result.structuredContent)).not.toContain("otro restaurante");
    for (const name of ["stock_consultar", "personal_consultar", "caja_consultar", "carta_consultar"]) {
      expect((await call(s, gerente as never, name)).result.isError).toBe(false);
    }
    expect((await s.audits(gerente)).some((a) => a.type === "mcp_consulta")).toBe(true);
  });
  it("caja no entra al MCP de gerente", async () => {
    const { s, caja } = await setup();
    const r = await handleManagerMcp(s, caja, { jsonrpc: "2.0", id: 1, method: "tools/list" }) as { error?: { message: string } };
    expect(r.error?.message).toContain("solo para dueño o gerente");
  });
  it("proponer no aplica; confirmar exige CONFIRMO y audita valor anterior/nuevo", async () => {
    const { s, gerente } = await setup();
    const prop = await call(s, gerente as never, "proponer_cambio_carta", { itemId: "burger", precioCentimos: 945, motivo: "sube la ternera" });
    const propuesta = (prop.result.structuredContent as unknown as { propuesta: { id: string; oldPriceCents: number } }).propuesta;
    expect(propuesta.oldPriceCents).toBe(895);
    expect((await s.menu(gerente)).find((m) => m.id === "burger")?.priceCents).toBe(895);
    const sinConfirmar = await call(s, gerente as never, "confirmar_cambio_carta", { propuestaId: propuesta.id, confirmacion: "si" });
    expect(sinConfirmar.result.isError).toBe(true);
    expect((await s.menu(gerente)).find((m) => m.id === "burger")?.priceCents).toBe(895);
    const ok = await call(s, gerente as never, "confirmar_cambio_carta", { propuestaId: propuesta.id, confirmacion: "CONFIRMO" });
    expect(ok.result.isError).toBe(false);
    expect((await s.menu(gerente)).find((m) => m.id === "burger")?.priceCents).toBe(945);
    expect((await s.audits(gerente)).some((a) => a.type === "mcp_cambio_carta" && a.detail.includes("895→945"))).toBe(true);
    const otraVez = await call(s, gerente as never, "confirmar_cambio_carta", { propuestaId: propuesta.id, confirmacion: "CONFIRMO" });
    expect(otraVez.result.isError).toBe(true);
  });
  it("no toca platos de otro tenant", async () => {
    const { s, gerente } = await setup();
    const r = await call(s, gerente as never, "proponer_cambio_carta", { itemId: "secreto", precioCentimos: 1, motivo: "x" });
    expect(r.result.isError).toBe(true);
    expect(r.result.content[0].text).toContain("no encontrado en este local");
  });
});
