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

describe("admin demo puede hacer de todo (solo tenant demo)", () => {
  it("cliente/quiosco, TPV/caja, cocina, stock, personal y MCP sin saltarse confirmaciones", async () => {
    const { MemoryStore, isDemoAdmin } = await import("./domain");
    const { handleManagerMcp } = await import("./mcp-gerente");
    const s = new MemoryStore();
    const admin = (await s.userByEmail("admin@kantado.local"))!;
    expect(isDemoAdmin(admin)).toBe(true);
    expect(isDemoAdmin({ ...admin, tenantId: "tenant-real" })).toBe(false);
    // Como cliente en quiosco (tarjeta simulada; efectivo en quiosco sigue prohibido).
    const pedido = await s.createOrder(admin, { clientOrderId: "admin-1", channel: "kiosko", paymentMethod: "tarjeta_simulada", lines: [{ itemId: "burger", qty: 1 }] });
    await expect(s.createOrder(admin, { clientOrderId: "admin-2", channel: "kiosko", paymentMethod: "efectivo", lines: [{ itemId: "burger", qty: 1 }] })).rejects.toThrow(/efectivo/);
    // Como cocina por estaciones y pase.
    await s.advance(admin, pedido.id, "plancha");
    await s.advance(admin, pedido.id, "plancha");
    expect((await s.advance(admin, pedido.id, "pase")).status).toBe("entregado");
    // Caja + TPV con descuento (motivo obligatorio y auditoría, como todos).
    await s.openCash(admin, 5000);
    await expect(s.createOrder(admin, { clientOrderId: "admin-3", channel: "tpv", paymentMethod: "efectivo", lines: [{ itemId: "patatas", qty: 1 }], discountPercentBps: 1000 })).rejects.toThrow(/motivo/);
    await s.createOrder(admin, { clientOrderId: "admin-3", channel: "tpv", paymentMethod: "efectivo", lines: [{ itemId: "patatas", qty: 1 }], discountPercentBps: 1000, discountReason: "prueba admin" });
    expect((await s.closeCash(admin, 5310)).differenceCents).toBe(0);
    // Stock, personal/fichaje y auditoría.
    await s.adjustStock(admin, { ingredientId: "pan", deltaMilli: 10000, type: "entrada", reason: "prueba admin" });
    expect((await s.staff(admin)).employees.length).toBeGreaterThan(3);
    await s.clock(admin, { action: "entrada", station: "cocina" });
    expect((await s.audits(admin)).some((a) => a.detail.includes("prueba admin"))).toBe(true);
    // Gerente por MCP: proponer no aplica y CONFIRMO sigue obligatorio.
    const prop = await handleManagerMcp(s, admin, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "proponer_cambio_carta", arguments: { itemId: "burger", precioCentimos: 945, motivo: "prueba" } } }) as { result: { structuredContent: { propuesta: { id: string } } } };
    const sin = await handleManagerMcp(s, admin, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "confirmar_cambio_carta", arguments: { propuestaId: prop.result.structuredContent.propuesta.id, confirmacion: "si" } } }) as { result: { isError: boolean } };
    expect(sin.result.isError).toBe(true);
    expect((await s.menu(admin)).find((m) => m.id === "burger")?.priceCents).toBe(895);
  });
});

describe("tenant simulación 3D", () => {
  it("crea pedidos reales aislados y reset no toca demo principal", async () => {
    const s = new MemoryStore();
    const demoKiosk = (await s.userById("quiosco-demo"))!;
    const simKiosk = (await s.userById("quiosco-simulacion"))!;
    const simKitchen = (await s.userById("cocina-simulacion"))!;
    const simAdmin = (await s.userById("admin-simulacion"))!;
    const demoOrder = await s.createOrder(demoKiosk, {
      clientOrderId: "demo-principal-1", channel: "kiosko", paymentMethod: "tarjeta_simulada",
      lines: [{ itemId: "burger", qty: 1 }],
    });
    const simOrder = await s.createOrder(simKiosk, {
      clientOrderId: "sim3d-test-1", channel: "kiosko", paymentMethod: "tarjeta_simulada",
      lines: [{ itemId: "menu-clasico", qty: 2, modifiers: { remove: ["queso"] } }, { itemId: "croquetas", qty: 1 }],
    });
    expect(simOrder.tenantId).toBe("tenant-simulacion");
    expect(simOrder.simulation).toBe(true);
    expect(simOrder.payment.status).toBe("pagado_simulado");
    expect((await s.orders(demoKiosk)).map((o) => o.id)).toEqual([demoOrder.id]);
    expect((await s.orders(simKitchen)).map((o) => o.id)).toEqual([simOrder.id]);
    await s.advance(simKitchen, simOrder.id, "plancha");
    await s.advance(simKitchen, simOrder.id, "plancha");
    await s.advance(simKitchen, simOrder.id, "fritura");
    await s.advance(simKitchen, simOrder.id, "fritura");
    expect((await s.simulation()).orders[0].status).toBe("listo");
    await s.advance(simKitchen, simOrder.id, "pase");
    const deliveredView = await s.simulation();
    expect(deliveredView.orders[0].status).toBe("entregado");
    expect(deliveredView.delivered).toBe(1);
    expect(deliveredView.salesCents).toBe(simOrder.totalCents);
    expect(deliveredView.active).toBe(0);
    const reset = await s.resetSimulation(simAdmin);
    expect(reset.salesCents).toBe(0);
    expect(reset.delivered).toBe(0);
    expect(reset.removedOrders).toBe(1);
    expect((await s.simulation()).orders).toHaveLength(0);
    expect((await s.orders(demoKiosk)).map((o) => o.id)).toEqual([demoOrder.id]);
  });
});

import { confirmPlanTaskInState, createIncidentInState, operationsViewInState, planningViewInState, seedState, upsertPlanTaskInState } from "./domain";
describe("planificación jornada app real", () => {
  it("tenant aislado, editable por gerente, confirma responsable y audita", () => {
    const state = seedState();
    const gerente = state.users.find((u) => u.id === "gerente-demo")!;
    const cocina = state.users.find((u) => u.id === "cocina-demo")!;
    const camarero = state.users.find((u) => u.id === "camarero-demo")!;
    const simAdmin = state.users.find((u) => u.id === "admin-simulacion")!;
    const plan = planningViewInState(state, gerente);
    expect(plan.settings).toMatchObject({ openTime: "12:00", closeTime: "23:30", lastOrderTime: "23:10" });
    expect(plan.tasks.length).toBeGreaterThan(20);
    expect(plan.tasks.every((t) => t.tenantId === "tenant-demo")).toBe(true);
    expect(planningViewInState(state, simAdmin).tasks.every((t) => t.tenantId === "tenant-simulacion")).toBe(true);
    const task = upsertPlanTaskInState(state, gerente, { title: "Limpiar baños extra", startTime: "18:00", durationMinutes: 15, category: "limpieza", ownerId: cocina.id });
    expect(() => confirmPlanTaskInState(state, camarero, task.id, "hecha")).toThrow(/responsable/);
    expect(confirmPlanTaskInState(state, cocina, task.id, "hecha").status).toBe("hecha");
    expect(state.audits.some((a) => a.type === "planificacion_tarea_confirmada")).toBe(true);
    expect(() => upsertPlanTaskInState(state, cocina, { title: "No", startTime: "18:00", ownerId: cocina.id })).toThrow(/Sin permiso/);
  });
  it("operación: alertas, previsión, rentabilidad, incidencias y cierre", () => {
    const state = seedState();
    const gerente = state.users.find((u) => u.id === "gerente-demo")!;
    state.ingredients.find((i) => i.tenantId === "tenant-demo" && i.id === "pan")!.stockMilli = 0;
    createIncidentInState(state, gerente, { title: "Baño sucio", category: "limpieza", severity: "media" });
    const ops = operationsViewInState(state, gerente, new Date("2026-12-27T20:00:00Z"));
    expect(ops.alerts.join(" ")).toContain("Stock mínimo");
    expect(ops.supplierOrder[0].suggestedOrder).toBeGreaterThan(0);
    expect(ops.forecast.length).toBeGreaterThan(10);
    expect(ops.profitability.dayHours).toBe(11.5);
    expect(ops.closing.openIncidents).toBe(1);
  });
});
