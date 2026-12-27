import { describe, expect, it } from "vitest";
import { MemoryStore } from "./domain";
const input = { clientOrderId: "pedido-1", channel: "kiosko" as const, paymentMethod: "tarjeta_simulada" as const, lines: [{ itemId: "burger", qty: 2 }, { itemId: "patatas", qty: 1 }] };
describe("KANTADO primera tanda", () => {
  it("aísla carta y pedidos entre tenants", async () => {
    const s = new MemoryStore(); const demo = await s.user("gerente-demo"); const otro = await s.user("gerente-otro");
    expect((await s.menu(demo)).map(m => m.id)).not.toContain("secreto");
    await s.createOrder(await s.user("quiosco-demo"), input);
    expect(await s.orders(otro)).toHaveLength(0);
  });
  it("pedido idempotente, céntimos e IVA incluido", async () => {
    const s = new MemoryStore(); const q = await s.user("quiosco-demo");
    const a = await s.createOrder(q, input); const b = await s.createOrder(q, input);
    expect(b.id).toBe(a.id); expect(a.totalCents).toBe(2135); expect(a.taxCents).toBe(194); expect(a.pickupCode).toMatch(/^K-\d{4}$/);
    expect(a.lines[0].station).toBe("plancha"); expect(a.lines[0].allergens).toContain("gluten");
  });
  it("cocina avanza y quiosco no puede avanzar", async () => {
    const s = new MemoryStore(); const o = await s.createOrder(await s.user("quiosco-demo"), input);
    await expect(s.advance(await s.user("quiosco-demo"), o.id)).rejects.toThrow("Sin permiso");
    expect((await s.advance(await s.user("cocina-demo"), o.id)).status).toBe("preparando");
  });
  it("carta ES/EN", async () => {
    const s = new MemoryStore(); const menu = await s.menu(await s.user("gerente-demo"));
    expect(menu[0].name).toEqual({ es: "Hamburguesa KANTADO", en: "KANTADO burger" });
  });
});
