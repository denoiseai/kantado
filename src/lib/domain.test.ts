import { describe, expect, it } from "vitest";
import { MemoryStore, ticketText } from "./domain";
import { hashSecret, makeSession, readSession, sessionCookie, verifySecret } from "./auth";
const input = { clientOrderId: "pedido-1", channel: "kiosko" as const, paymentMethod: "tarjeta_simulada" as const, lines: [{ itemId: "burger", qty: 2 }, { itemId: "patatas", qty: 1 }] };
async function user(s: MemoryStore, id: string) { const u = await s.userById(id); if (!u) throw new Error(id); return u; }
describe("KANTADO", () => {
  it("aísla carta, pedidos, stock y personal entre tenants", async () => {
    const s = new MemoryStore(); const demo = await user(s, "gerente-demo"); const otro = await user(s, "gerente-otro");
    expect((await s.menu(demo)).map(m => m.id)).not.toContain("secreto");
    await s.createOrder(await user(s, "quiosco-demo"), input);
    expect(await s.orders(otro)).toHaveLength(0);
    expect((await s.inventory(otro)).ingredients).toHaveLength(0);
    expect((await s.staff(otro)).employees.map(e => e.id)).not.toContain("caja-demo");
  });
  it("pedido idempotente, céntimos, IVA, ticket y descuento de stock por receta", async () => {
    const s = new MemoryStore(); const q = await user(s, "quiosco-demo");
    const before = (await s.inventory(await user(s, "gerente-demo"))).ingredients.find(i => i.id === "ternera")!.stockMilli;
    const a = await s.createOrder(q, input); const b = await s.createOrder(q, input);
    expect(b.id).toBe(a.id); expect(a.subtotalCents).toBe(2135); expect(a.totalCents).toBe(2135); expect(a.taxCents).toBe(194);
    expect(a.pickupCode).toMatch(/^K-\d{4}$/); expect(a.ticketNumber).toMatch(/^\d{8}-0001$/);
    expect(ticketText(a)).toContain("sin validez fiscal");
    const after = (await s.inventory(await user(s, "gerente-demo"))).ingredients.find(i => i.id === "ternera")!.stockMilli;
    expect(before - after).toBe(240_000);
  });
  it("86 automático y merma auditada sin stock negativo", async () => {
    const s = new MemoryStore(); const g = await user(s, "gerente-demo");
    await s.adjustStock(g, { ingredientId: "nuez", deltaMilli: -100_000, type: "merma", reason: "caducada" });
    expect((await s.menu(g)).find(m => m.id === "ensalada")?.available).toBe(false);
    await expect(s.createOrder(await user(s, "quiosco-demo"), { ...input, clientOrderId: "p86", lines: [{ itemId: "ensalada", qty: 1 }] })).rejects.toThrow("86");
    await expect(s.adjustStock(g, { ingredientId: "nuez", deltaMilli: -1000, type: "merma", reason: "otra" })).rejects.toThrow("negativo");
    expect((await s.audits(g))[0].detail).toContain("caducada");
  });
  it("descuento con motivo, límite por rol, PIN aprobador y auditoría", async () => {
    const s = new MemoryStore(); const caja = await user(s, "caja-demo"); await s.openCash(caja, 5000);
    const base = { clientOrderId: "desc-1", channel: "tpv" as const, paymentMethod: "efectivo" as const, lines: [{ itemId: "burger", qty: 1 }] };
    await expect(s.createOrder(caja, { ...base, discountPercentBps: 1000 })).rejects.toThrow("motivo");
    await expect(s.createOrder(caja, { ...base, clientOrderId: "desc-2", discountPercentBps: 2000, discountReason: "cliente" })).rejects.toThrow("PIN");
    const order = await s.createOrder(caja, { ...base, clientOrderId: "desc-3", discountPercentBps: 2000, discountReason: "cliente habitual", approverPinHash: hashSecret("4444") });
    expect(order.discount?.amountCents).toBe(179); expect(order.totalCents).toBe(716); expect(order.discount?.approvedBy).toBeTruthy();
    expect((await s.audits(await user(s, "gerente-demo"))).some(a => a.type === "descuento")).toBe(true);
  });
  it("personal: cuadro, fichaje, pausa, estación y quién está", async () => {
    const s = new MemoryStore(); const cocina = await user(s, "cocina-demo");
    expect((await s.staff(cocina)).shifts.length).toBeGreaterThan(0);
    await s.clock(cocina, { action: "entrada", station: "plancha" });
    await s.clock(cocina, { action: "pausa", station: "plancha" });
    const view = await s.staff(cocina);
    expect(view.now.find(n => n.userId === "cocina-demo")).toMatchObject({ present: true, paused: true, station: "plancha" });
    await expect(s.clock(cocina, { action: "entrada" })).rejects.toThrow("Ya estás dentro");
  });
  it("caja ciega: no enseña esperado hasta cerrar y arquea en céntimos", async () => {
    const s = new MemoryStore(); const caja = await user(s, "caja-demo");
    await s.openCash(caja, 5000);
    await s.createOrder(caja, { clientOrderId: "caja-1", channel: "tpv", paymentMethod: "efectivo", lines: [{ itemId: "refresco", qty: 2 }] });
    const openView = await s.cash(caja);
    expect(openView.open).not.toHaveProperty("expectedCents");
    const closed = await s.closeCash(caja, 5490);
    expect(closed.expectedCents).toBe(5500); expect(closed.differenceCents).toBe(-10);
  });
  it("login: contraseña/PIN con hash y sesión firmada", async () => {
    const s = new MemoryStore(); const gerente = await s.userByEmail("gerente@kantado.local");
    expect(verifySecret("kantado123", gerente?.passwordHash)).toBe(true);
    expect(verifySecret("mal", gerente?.passwordHash)).toBe(false);
    expect(verifySecret("1111", (await user(s, "caja-demo")).pinHash)).toBe(true);
    expect(readSession(makeSession("caja-demo"))).toBe("caja-demo");
    expect(readSession(makeSession("caja-demo") + "x")).toBeNull();
  });
  it("cocina avanza y quiosco no puede avanzar; carta ES/EN", async () => {
    const s = new MemoryStore(); const o = await s.createOrder(await user(s, "quiosco-demo"), input);
    await expect(s.advance(await user(s, "quiosco-demo"), o.id)).rejects.toThrow("Sin permiso");
    expect((await s.advance(await user(s, "cocina-demo"), o.id, "plancha")).status).toBe("preparando");
    expect((await s.menu(await user(s, "gerente-demo"))).find(m => m.id === "burger")?.name).toEqual({ es: "Hamburguesa KANTADO", en: "KANTADO burger" });
  });
  it("crítico QA: quiosco sin efectivo, caja previa, personal privado, cocina por estación y ticket Madrid", async () => {
    const s = new MemoryStore(); const q = await user(s, "quiosco-demo"); const caja = await user(s, "caja-demo"); const cocina = await user(s, "cocina-demo");
    await expect(s.createOrder(q, { ...input, clientOrderId: "q-cash", paymentMethod: "efectivo" })).rejects.toThrow("no se acepta efectivo");
    await expect(s.createOrder(caja, { clientOrderId: "sin-caja", channel: "tpv", paymentMethod: "efectivo", lines: [{ itemId: "refresco", qty: 1 }] })).rejects.toThrow("Abre la caja");
    const staff = await s.staff(caja);
    expect(staff.employees.every(e => !("email" in e) && !("hourlyCostCents" in e))).toBe(true);
    const o = await s.createOrder(q, { ...input, clientOrderId: "estaciones" });
    await s.advance(cocina, o.id, "plancha"); const planchaListo = await s.advance(cocina, o.id, "plancha");
    expect(planchaListo.status).toBe("preparando");
    expect(planchaListo.lines.find(l => l.station === "plancha")?.status).toBe("listo");
    expect(planchaListo.lines.find(l => l.station === "fritura")?.status).toBe("recibido");
    await expect(s.advance(cocina, o.id, "pase")).rejects.toThrow("faltan estaciones");
    await s.advance(cocina, o.id, "fritura"); expect((await s.advance(cocina, o.id, "fritura")).status).toBe("listo");
    expect((await s.advance(cocina, o.id, "pase")).status).toBe("entregado");
    const ticket = ticketText({ ...o, createdAt: "2026-12-27T15:11:00.000Z" });
    expect(ticket).toContain("16:11");
    process.env.SESSION_SECRET = "test-secret-no-real";
    expect(sessionCookie("x")).toContain("HttpOnly");
  });
  it("menú precio cerrado con tamaño, bebida, extras, quitar e imágenes/categorías", async () => {
    const s = new MemoryStore(); const q = await user(s, "quiosco-demo"); const g = await user(s, "gerente-demo");
    const menu = await s.menu(g);
    expect(menu.find(m => m.id === "menu-clasico")).toMatchObject({ category: "Menús", subcategory: "Clásicos", isMenu: true, image: "/images/menu-clasico.svg" });
    expect(menu.every(m => m.category && m.subcategory && m.image)).toBe(true);
    const quesoBefore = (await s.inventory(g)).ingredients.find(i => i.id === "queso")!.stockMilli;
    const o = await s.createOrder(q, { clientOrderId: "menu-1", channel: "kiosko", paymentMethod: "tarjeta_simulada", lines: [{ itemId: "menu-clasico", qty: 1, modifiers: { size: "grande", drink: "agua", extras: ["bacon"], remove: ["queso"] } }] });
    expect(o.totalCents).toBe(1195 + 150 + 120);
    expect(o.lines[0].modifierLabels).toContain("Sin queso");
    const inv = await s.inventory(g);
    expect(inv.ingredients.find(i => i.id === "queso")!.stockMilli).toBe(quesoBefore);
    expect(inv.ingredients.find(i => i.id === "agua")!.stockMilli).toBe(47_000);
    expect(inv.ingredients.find(i => i.id === "patata")!.stockMilli).toBe(9_000_000 - 250_000);
    await expect(s.createOrder(q, { clientOrderId: "menu-2", channel: "kiosko", paymentMethod: "tarjeta_simulada", lines: [{ itemId: "burger", qty: 1, modifiers: { size: "grande" } }] })).rejects.toThrow("solo va en menús");
  });
});
