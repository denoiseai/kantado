export type Role = "dueno" | "gerente" | "encargado" | "camarero" | "cocina" | "caja" | "quiosco";
export type Channel = "kiosko" | "tpv";
export type OrderStatus = "recibido" | "preparando" | "listo" | "entregado";
export interface User { id: string; tenantId: string; localId: string; name: string; role: Role }
export interface MenuItem { id: string; tenantId: string; localId: string; station: string; priceCents: number; taxRateBps: number; allergens: string[]; name: { es: string; en: string }; description: { es: string; en: string }; available: boolean }
export interface OrderLine { itemId: string; nameEs: string; station: string; qty: number; unitPriceCents: number; lineTotalCents: number; allergens: string[] }
export interface Order { id: string; tenantId: string; localId: string; clientOrderId: string; pickupCode: string; channel: Channel; status: OrderStatus; lines: OrderLine[]; totalCents: number; taxCents: number; payment: { method: "tarjeta_simulada" | "efectivo"; status: "pagado_simulado" | "pagado_efectivo"; amountCents: number }; createdAt: string; promisedAt: string }
export interface CreateOrderInput { clientOrderId: string; channel: Channel; paymentMethod: "tarjeta_simulada" | "efectivo"; lines: { itemId: string; qty: number }[] }

export const seedUsers: User[] = [
  { id: "gerente-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Gerente demo", role: "gerente" },
  { id: "quiosco-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Quiosco 1", role: "quiosco" },
  { id: "caja-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Caja demo", role: "caja" },
  { id: "cocina-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Cocina demo", role: "cocina" },
  { id: "gerente-otro", tenantId: "tenant-otro", localId: "local-otro", name: "Gerente otro restaurante", role: "gerente" },
];
export const seedMenu: MenuItem[] = [
  { id: "burger", tenantId: "tenant-demo", localId: "local-centro", station: "plancha", priceCents: 895, taxRateBps: 1000, allergens: ["gluten", "huevo"], name: { es: "Hamburguesa KANTADO", en: "KANTADO burger" }, description: { es: "Ternera, queso y salsa de la casa", en: "Beef, cheese and house sauce" }, available: true },
  { id: "patatas", tenantId: "tenant-demo", localId: "local-centro", station: "fritura", priceCents: 345, taxRateBps: 1000, allergens: [], name: { es: "Patatas fritas", en: "Fries" }, description: { es: "Con sal marina", en: "With sea salt" }, available: true },
  { id: "ensalada", tenantId: "tenant-demo", localId: "local-centro", station: "frio", priceCents: 695, taxRateBps: 1000, allergens: ["frutos de cáscara"], name: { es: "Ensalada de la casa", en: "House salad" }, description: { es: "Verde, tomate y nueces", en: "Greens, tomato and walnuts" }, available: true },
  { id: "refresco", tenantId: "tenant-demo", localId: "local-centro", station: "barra", priceCents: 250, taxRateBps: 1000, allergens: [], name: { es: "Refresco", en: "Soft drink" }, description: { es: "33 cl, bien frío", en: "33 cl, chilled" }, available: true },
  { id: "secreto", tenantId: "tenant-otro", localId: "local-otro", station: "plancha", priceCents: 100, taxRateBps: 1000, allergens: [], name: { es: "Plato de otro restaurante", en: "Other restaurant dish" }, description: { es: "No debe verse en demo", en: "Must not appear in demo" }, available: true },
];

export function can(user: User, action: "menu:read" | "order:create" | "order:read" | "order:advance") {
  if (["dueno", "gerente", "encargado"].includes(user.role)) return true;
  if (action === "menu:read") return true;
  if (action === "order:create") return ["quiosco", "caja", "camarero"].includes(user.role);
  if (action === "order:read") return ["quiosco", "caja", "camarero", "cocina"].includes(user.role);
  return user.role === "cocina";
}
export function requireCan(user: User, action: Parameters<typeof can>[1]) {
  if (!can(user, action)) throw new Error(`Sin permiso: ${user.role} no puede ${action}`);
}
export function formatMoney(cents: number, lang: "es" | "en" = "es") {
  return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-GB", { style: "currency", currency: "EUR" }).format(cents / 100);
}
function pickupCode(clientOrderId: string) {
  let hash = 0; for (const c of clientOrderId) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return `K-${String(1000 + (hash % 9000))}`;
}
export function buildOrder(user: User, menu: MenuItem[], input: CreateOrderInput, now = new Date()): Order {
  requireCan(user, "order:create");
  if (!input.clientOrderId || !input.lines.length) throw new Error("Pedido vacío");
  const lines = input.lines.map(({ itemId, qty }) => {
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) throw new Error("Cantidad no válida");
    const item = menu.find((m) => m.id === itemId && m.tenantId === user.tenantId && m.localId === user.localId && m.available);
    if (!item) throw new Error(`Plato no disponible en este local: ${itemId}`);
    return { itemId, nameEs: item.name.es, station: item.station, qty, unitPriceCents: item.priceCents, lineTotalCents: item.priceCents * qty, allergens: item.allergens };
  });
  const totalCents = lines.reduce((s, l) => s + l.lineTotalCents, 0);
  // Precios con IVA incluido. En esta tanda todos los platos demo van al 10 %.
  const taxCents = totalCents - Math.round(totalCents / 1.1);
  return { id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, clientOrderId: input.clientOrderId, pickupCode: pickupCode(input.clientOrderId), channel: input.channel, status: "recibido", lines, totalCents, taxCents, payment: { method: input.paymentMethod, status: input.paymentMethod === "efectivo" ? "pagado_efectivo" : "pagado_simulado", amountCents: totalCents }, createdAt: now.toISOString(), promisedAt: new Date(now.getTime() + 12 * 60000).toISOString() };
}
export function nextStatus(status: OrderStatus): OrderStatus {
  return status === "recibido" ? "preparando" : status === "preparando" ? "listo" : "entregado";
}

export interface Store {
  user(id: string): Promise<User>;
  menu(user: User): Promise<MenuItem[]>;
  createOrder(user: User, input: CreateOrderInput): Promise<Order>;
  orders(user: User): Promise<Order[]>;
  advance(user: User, orderId: string): Promise<Order>;
}
export class MemoryStore implements Store {
  ordersData: Order[] = [];
  async user(id: string) { const u = seedUsers.find((x) => x.id === id); if (!u) throw new Error("Usuario demo no válido"); return u; }
  async menu(user: User) { requireCan(user, "menu:read"); return seedMenu.filter((m) => m.tenantId === user.tenantId && m.localId === user.localId && m.available); }
  async createOrder(user: User, input: CreateOrderInput) {
    const existing = this.ordersData.find((o) => o.tenantId === user.tenantId && o.clientOrderId === input.clientOrderId);
    if (existing) return existing;
    const order = buildOrder(user, seedMenu, input); this.ordersData.push(order); return order;
  }
  async orders(user: User) { requireCan(user, "order:read"); return this.ordersData.filter((o) => o.tenantId === user.tenantId && o.localId === user.localId).slice().reverse(); }
  async advance(user: User, orderId: string) {
    requireCan(user, "order:advance");
    const order = this.ordersData.find((o) => o.id === orderId && o.tenantId === user.tenantId && o.localId === user.localId);
    if (!order) throw new Error("Pedido no encontrado en este local");
    order.status = nextStatus(order.status); return order;
  }
}
