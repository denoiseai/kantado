import { DAY_TASKS, demandFactor } from "./demo3d";
export type Role = "dueno" | "gerente" | "encargado" | "camarero" | "cocina" | "caja" | "quiosco";
export type Channel = "kiosko" | "tpv";
export type OrderStatus = "recibido" | "preparando" | "listo" | "entregado";
export interface User { id: string; tenantId: string; localId: string; name: string; role: Role; email?: string; passwordHash?: string; pinHash?: string; station?: string; hourlyCostCents?: number }
export type PublicUser = Omit<User, "passwordHash" | "pinHash">;
export const publicUser = (u: User): PublicUser => { const { passwordHash, pinHash, ...rest } = u; return rest; };
export interface MenuItem { id: string; tenantId: string; localId: string; station: string; priceCents: number; taxRateBps: number; allergens: string[]; name: { es: string; en: string }; description: { es: string; en: string }; available: boolean; category?: string; subcategory?: string; image?: string; isMenu?: boolean; components?: string[] }
export interface OrderModifiers { size?: "mediano" | "grande"; drink?: "refresco" | "agua"; extras?: string[]; remove?: string[] }
export const MENU_SIZES = { mediano: { label: { es: "Mediano", en: "Medium" }, deltaCents: 0 }, grande: { label: { es: "Grande", en: "Large" }, deltaCents: 150 } } as const;
export const MENU_EXTRAS: Record<string, { label: { es: string; en: string }; priceCents: number; ingredientId?: string; qtyMilli?: number }> = {
  queso_extra: { label: { es: "Queso extra", en: "Extra cheese" }, priceCents: 80, ingredientId: "queso", qtyMilli: 20000 },
  bacon: { label: { es: "Bacon", en: "Bacon" }, priceCents: 120, ingredientId: "bacon", qtyMilli: 30000 },
  salsa_extra: { label: { es: "Salsa extra", en: "Extra sauce" }, priceCents: 30 },
};
export const REMOVABLE: Record<string, { label: { es: string; en: string }; ingredientId?: string }> = {
  queso: { label: { es: "Sin queso", en: "No cheese" }, ingredientId: "queso" },
  salsa: { label: { es: "Sin salsa", en: "No sauce" } },
  nuez: { label: { es: "Sin nueces", en: "No walnuts" }, ingredientId: "nuez" },
  tomate: { label: { es: "Sin tomate", en: "No tomato" }, ingredientId: "tomate" },
};
export interface Ingredient { id: string; tenantId: string; localId: string; name: string; unit: "g" | "ml" | "ud"; stockMilli: number; minMilli: number }
export interface RecipeLine { ingredientId: string; qtyMilli: number }
export interface Recipe { id: string; tenantId: string; localId: string; itemId: string; lines: RecipeLine[] }
export interface OrderLine { itemId: string; nameEs: string; station: string; qty: number; unitPriceCents: number; lineTotalCents: number; allergens: string[]; status?: OrderStatus; modifiers?: OrderModifiers; modifierLabels?: string[] }
export interface Discount { percentBps: number; amountCents: number; reason: string; requestedBy: string; approvedBy?: string }
export interface Order { id: string; tenantId: string; localId: string; clientOrderId: string; pickupCode: string; ticketNumber: string; channel: Channel; status: OrderStatus; lines: OrderLine[]; subtotalCents: number; discount?: Discount; totalCents: number; taxCents: number; payment: { method: "tarjeta_simulada" | "efectivo"; status: "pagado_simulado" | "pagado_efectivo"; amountCents: number }; createdBy: string; createdAt: string; promisedAt: string; cashSessionId?: string; simulation?: boolean; source?: string }
export interface CreateOrderInput { clientOrderId: string; channel: Channel; paymentMethod: "tarjeta_simulada" | "efectivo"; lines: { itemId: string; qty: number; modifiers?: OrderModifiers }[]; discountPercentBps?: number; discountReason?: string; approverPinHash?: string }
export interface Shift { id: string; tenantId: string; localId: string; userId: string; date: string; start: string; end: string; station: string }
export interface ClockEvent { id: string; tenantId: string; localId: string; userId: string; action: "entrada" | "salida" | "pausa" | "fin_pausa"; station: string; at: string }
export interface CashSession { id: string; tenantId: string; localId: string; openedBy: string; openedAt: string; floatCents: number; closedBy?: string; closedAt?: string; countedCents?: number; expectedCents?: number; differenceCents?: number }
export interface AuditEvent { id: string; tenantId: string; localId: string; actorId: string; type: string; detail: string; at: string }
export interface MenuChangeProposal { id: string; tenantId: string; localId: string; actorId: string; itemId: string; itemName: string; reason: string; oldPriceCents: number; newPriceCents?: number; oldAvailable: boolean; newAvailable?: boolean; status: "pendiente" | "aplicada" | "rechazada"; createdAt: string; expiresAt: string; resolvedAt?: string; resolvedBy?: string }
export type PlanTaskStatus = "pendiente" | "en_curso" | "hecha" | "incidencia" | "cancelada";
export interface PlanSettings { id: string; tenantId: string; localId: string; openTime: string; closeTime: string; lastOrderTime: string; foodCostPercent: number; rentHourCents: number; energyHourCents: number; consumablesHourCents: number; cardCommissionPercent: number; baseOrdersPerHour: number }
export interface DayPlanTask { id: string; tenantId: string; localId: string; date: string; templateId?: string; startTime: string; durationMinutes: number; title: string; category: string; ownerId: string; ownerLabel: string; status: PlanTaskStatus; confirmedBy?: string; confirmedAt?: string; note?: string; createdBy: string; updatedAt: string }
export interface OperationIncident { id: string; tenantId: string; localId: string; title: string; category: string; severity: "baja" | "media" | "alta"; status: "abierta" | "resuelta"; createdBy: string; createdAt: string; resolvedBy?: string; resolvedAt?: string; note?: string }
export interface State { users: User[]; menu: MenuItem[]; ingredients: Ingredient[]; recipes: Recipe[]; orders: Order[]; shifts: Shift[]; clocks: ClockEvent[]; cash: CashSession[]; audits: AuditEvent[]; proposals: MenuChangeProposal[]; planSettings: PlanSettings[]; planTasks: DayPlanTask[]; incidents: OperationIncident[] }
const PASS = "kantado-demo-salt:24f982c46179d326b900143da0536d57014f208faedaa9e86d86005235eb8f2e";
const PIN: Record<string, string> = {
  "1111": "kantado-demo-salt:94a3095a12721ec34cc65e698f9c3bc6eb55eea7f1382c091e515317d54ee16e",
  "2222": "kantado-demo-salt:a756d8ef5b8be764517bd595e3f1c5ff550d0fe86c55b7b7c55fceb6d40d9029",
  "3333": "kantado-demo-salt:391bf189eec5cc94d3730997a6c7985e5c5005f20718f6a48eb27bdd505e1c4a",
  "4444": "kantado-demo-salt:9e1119e981f629ddc52a683b63efb18c66e37118c0ea6a813dc5d8fde6f1c4b3",
  "9999": "kantado-demo-salt:6edf416060e5e5ac3ce07f1382557c750553a109318c326eb1075dab54fac2a9",
};
export const SIM_TENANT_ID = "tenant-simulacion";
export const SIM_LOCAL_ID = "local-simulacion";
export const seedUsers: User[] = [
  // Admin demo (Ángel, 2026-12-27: «que el admin pueda hacer de todo» para
  // probar sin volverse locos). Solo existe en el tenant demo ficticio, con
  // rol dueño explícito; en producción real no hay usuario admin semilla y
  // los permisos siguen siendo por rol. No se salta confirmaciones de
  // precio/dinero (CONFIRMO, motivo de descuento) ni la auditoría.
  { id: "admin-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Admin demo", role: "dueno", email: "admin@kantado.local", passwordHash: PASS, pinHash: PIN["4444"], station: "sala", hourlyCostCents: 0 },
  { id: "dueno-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Dueña demo", role: "dueno", email: "dueno@kantado.local", passwordHash: PASS, hourlyCostCents: 0 },
  { id: "gerente-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Gerente demo", role: "gerente", email: "gerente@kantado.local", passwordHash: PASS, pinHash: PIN["4444"], station: "sala", hourlyCostCents: 1800 },
  { id: "encargado-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Encargada demo", role: "encargado", pinHash: PIN["4444"], station: "sala", hourlyCostCents: 1500 },
  { id: "quiosco-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Quiosco 1", role: "quiosco", pinHash: PIN["9999"], station: "quiosco" },
  { id: "caja-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Caja demo", role: "caja", pinHash: PIN["1111"], station: "caja", hourlyCostCents: 1200 },
  { id: "cocina-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Cocina demo", role: "cocina", pinHash: PIN["2222"], station: "plancha", hourlyCostCents: 1300 },
  { id: "camarero-demo", tenantId: "tenant-demo", localId: "local-centro", name: "Camarero demo", role: "camarero", pinHash: PIN["3333"], station: "sala", hourlyCostCents: 1200 },
  { id: "gerente-otro", tenantId: "tenant-otro", localId: "local-otro", name: "Gerente otro restaurante", role: "gerente", email: "gerente@otro.local", passwordHash: PASS },
  // Tenant simulación 3D: pedidos reales de la demo, aislados del tenant demo principal.
  { id: "admin-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, name: "Admin simulación", role: "dueno", email: "admin@simulacion.kantado.local", passwordHash: PASS, pinHash: PIN["4444"], station: "sala", hourlyCostCents: 0 },
  { id: "gerente-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, name: "Gerente simulación", role: "gerente", email: "gerente@simulacion.kantado.local", passwordHash: PASS, pinHash: PIN["4444"], station: "sala", hourlyCostCents: 1800 },
  { id: "quiosco-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, name: "Quiosco simulación 3D", role: "quiosco", pinHash: PIN["9999"], station: "quiosco" },
  { id: "caja-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, name: "Caja simulación", role: "caja", pinHash: PIN["1111"], station: "caja", hourlyCostCents: 1200 },
  { id: "cocina-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, name: "Cocina simulación", role: "cocina", pinHash: PIN["2222"], station: "plancha", hourlyCostCents: 1300 },
  { id: "camarero-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, name: "Sala simulación", role: "camarero", pinHash: PIN["3333"], station: "sala", hourlyCostCents: 1200 },
];
export const seedMenu: MenuItem[] = [
  { id: "menu-clasico", tenantId: "tenant-demo", localId: "local-centro", station: "plancha", priceCents: 1195, taxRateBps: 1000, allergens: ["gluten", "huevo"], name: { es: "Menú hamburguesa", en: "Burger menu" }, description: { es: "Hamburguesa + patatas + bebida. Precio cerrado.", en: "Burger + fries + drink. Fixed price." }, available: true, category: "Menús", subcategory: "Clásicos", image: "/images/menu-clasico.svg", isMenu: true, components: ["Hamburguesa KANTADO", "Patatas fritas", "Bebida a elegir"] },
  { id: "menu-ensalada", tenantId: "tenant-demo", localId: "local-centro", station: "frio", priceCents: 1095, taxRateBps: 1000, allergens: ["frutos de cáscara"], name: { es: "Menú ensalada", en: "Salad menu" }, description: { es: "Ensalada + patatas + bebida. Precio cerrado.", en: "Salad + fries + drink. Fixed price." }, available: true, category: "Menús", subcategory: "Ligeros", image: "/images/menu-ensalada.svg", isMenu: true, components: ["Ensalada de la casa", "Patatas fritas", "Bebida a elegir"] },
  { id: "burger", tenantId: "tenant-demo", localId: "local-centro", station: "plancha", priceCents: 895, taxRateBps: 1000, allergens: ["gluten", "huevo"], name: { es: "Hamburguesa KANTADO", en: "KANTADO burger" }, description: { es: "Ternera, queso y salsa de la casa", en: "Beef, cheese and house sauce" }, available: true, category: "Hamburguesas", subcategory: "Clásicos", image: "/images/burger.svg" },
  { id: "patatas", tenantId: "tenant-demo", localId: "local-centro", station: "fritura", priceCents: 345, taxRateBps: 1000, allergens: [], name: { es: "Patatas fritas", en: "Fries" }, description: { es: "Con sal marina", en: "With sea salt" }, available: true, category: "Acompañamientos", subcategory: "Fritura", image: "/images/patatas.svg" },
  { id: "ensalada", tenantId: "tenant-demo", localId: "local-centro", station: "frio", priceCents: 695, taxRateBps: 1000, allergens: ["frutos de cáscara"], name: { es: "Ensalada de la casa", en: "House salad" }, description: { es: "Verde, tomate y nueces", en: "Greens, tomato and walnuts" }, available: true, category: "Ensaladas", subcategory: "Frío", image: "/images/ensalada.svg" },
  { id: "refresco", tenantId: "tenant-demo", localId: "local-centro", station: "barra", priceCents: 250, taxRateBps: 1000, allergens: [], name: { es: "Refresco", en: "Soft drink" }, description: { es: "33 cl, bien frío", en: "33 cl, chilled" }, available: true, category: "Bebidas", subcategory: "Refrescos", image: "/images/refresco.svg" },
  { id: "agua", tenantId: "tenant-demo", localId: "local-centro", station: "barra", priceCents: 150, taxRateBps: 1000, allergens: [], name: { es: "Agua", en: "Water" }, description: { es: "50 cl", en: "50 cl" }, available: true, category: "Bebidas", subcategory: "Agua", image: "/images/agua.svg" },
  { id: "secreto", tenantId: "tenant-otro", localId: "local-otro", station: "plancha", priceCents: 100, taxRateBps: 1000, allergens: [], name: { es: "Plato de otro restaurante", en: "Other restaurant dish" }, description: { es: "No debe verse en demo", en: "Must not appear in demo" }, available: true, category: "Menús", subcategory: "Clásicos", image: "/images/burger.svg" },
];
const ing = (id: string, name: string, unit: Ingredient["unit"], stock: number, min: number): Ingredient => ({ id, tenantId: "tenant-demo", localId: "local-centro", name, unit, stockMilli: stock * 1000, minMilli: min * 1000 });
export const seedIngredients: Ingredient[] = [ing("pan", "Pan de hamburguesa", "ud", 40, 10), ing("ternera", "Ternera", "g", 6000, 1200), ing("queso", "Queso", "g", 1000, 200), ing("patata", "Patata", "g", 9000, 1500), ing("lechuga", "Lechuga", "g", 1600, 400), ing("tomate", "Tomate", "g", 1000, 250), ing("nuez", "Nuez", "g", 100, 50), ing("lata", "Refresco lata", "ud", 48, 12), ing("agua", "Agua botella", "ud", 48, 12), ing("bacon", "Bacon", "g", 900, 200)];
const rec = (itemId: string, lines: [string, number][]): Recipe => ({ id: `receta-${itemId}`, tenantId: "tenant-demo", localId: "local-centro", itemId, lines: lines.map(([ingredientId, qty]) => ({ ingredientId, qtyMilli: qty * 1000 })) });
export const seedRecipes: Recipe[] = [rec("menu-clasico", [["pan", 1], ["ternera", 120], ["queso", 20], ["patata", 150], ["lata", 1]]), rec("menu-ensalada", [["lechuga", 80], ["tomate", 50], ["nuez", 10], ["patata", 150], ["lata", 1]]), rec("burger", [["pan", 1], ["ternera", 120], ["queso", 20]]), rec("patatas", [["patata", 150]]), rec("ensalada", [["lechuga", 80], ["tomate", 50], ["nuez", 10]]), rec("refresco", [["lata", 1]]), rec("agua", [["agua", 1]])];
export const seedSimulationMenu: MenuItem[] = [
  ...seedMenu.filter((item) => item.tenantId === "tenant-demo").map((item) => ({ ...structuredClone(item), tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID })),
  { id: "croquetas", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, station: "fritura", priceCents: 650, taxRateBps: 1000, allergens: ["gluten", "huevo", "leche"], name: { es: "Croquetas", en: "Croquettes" }, description: { es: "Croquetas de la simulación", en: "Simulation croquettes" }, available: true, category: "Acompañamientos", subcategory: "Fritura", image: "/images/patatas.svg" },
];
export const seedSimulationIngredients: Ingredient[] = seedIngredients.map((item) => ({
  ...structuredClone(item), tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID,
  stockMilli: item.stockMilli * 30, minMilli: item.minMilli * 2,
}));
export const seedSimulationRecipes: Recipe[] = [
  ...seedRecipes.map((item) => ({ ...structuredClone(item), tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID })),
  { id: "receta-croquetas", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, itemId: "croquetas", lines: [{ ingredientId: "patata", qtyMilli: 120_000 }] },
];
export function seedShifts(now = new Date()): Shift[] {
  const date = now.toISOString().slice(0, 10);
  const mk = (userId: string, start: string, end: string, station: string): Shift => ({ id: `turno-${userId}-${date}`, tenantId: "tenant-demo", localId: "local-centro", userId, date, start, end, station });
  const sim = (userId: string, start: string, end: string, station: string): Shift => ({ id: `turno-${userId}-${date}`, tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, userId, date, start, end, station });
  return [
    mk("gerente-demo", "09:00", "17:00", "sala"), mk("caja-demo", "10:00", "18:00", "caja"), mk("cocina-demo", "10:00", "18:00", "plancha"), mk("camarero-demo", "12:00", "20:00", "sala"),
    sim("gerente-simulacion", "09:00", "17:00", "sala"), sim("caja-simulacion", "10:00", "18:00", "caja"), sim("cocina-simulacion", "10:00", "18:00", "plancha"), sim("camarero-simulacion", "12:00", "20:00", "sala"),
  ];
}
export function seedPlanSettings(): PlanSettings[] {
  const base = { openTime: "12:00", closeTime: "23:30", lastOrderTime: "23:10", foodCostPercent: 32, rentHourCents: 1200, energyHourCents: 450, consumablesHourCents: 250, cardCommissionPercent: 0.8, baseOrdersPerHour: 14 };
  return [
    { id: "planificacion-local-centro", tenantId: "tenant-demo", localId: "local-centro", ...base },
    { id: "planificacion-local-simulacion", tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, ...base },
    { id: "planificacion-local-otro", tenantId: "tenant-otro", localId: "local-otro", ...base },
  ];
}
function planOwner(tenantId: string, owner: string): { ownerId: string; ownerLabel: string } {
  const suffix = tenantId === SIM_TENANT_ID ? "simulacion" : tenantId === "tenant-otro" ? "otro" : "demo";
  const text = owner.toLowerCase();
  const role = /cocina|parrilla|montaje|fritos/.test(text) ? "cocina" : /tpv|caja/.test(text) ? "caja" : /sala/.test(text) ? "camarero" : "gerente";
  return { ownerId: `${role}-${suffix}`, ownerLabel: owner };
}
export function seedPlanTasks(date = new Date().toISOString().slice(0, 10)): DayPlanTask[] {
  const locals = [
    { tenantId: "tenant-demo", localId: "local-centro" },
    { tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID },
    { tenantId: "tenant-otro", localId: "local-otro" },
  ];
  return locals.flatMap(({ tenantId, localId }) => DAY_TASKS.map((task) => {
    const totalMinutes = 12 * 60 + Math.floor(task.start / 60);
    const owner = planOwner(tenantId, task.owner);
    return {
      id: `tarea-${localId}-${date}-${task.id}`, tenantId, localId, date, templateId: task.id,
      startTime: `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`,
      durationMinutes: task.minutes, title: task.title, category: task.category,
      ...owner, status: "pendiente" as const, createdBy: "sistema", updatedAt: new Date().toISOString(),
    };
  }));
}
export function seedState(): State {
  return structuredClone({
    users: seedUsers,
    menu: [...seedMenu, ...seedSimulationMenu],
    ingredients: [...seedIngredients, ...seedSimulationIngredients],
    recipes: [...seedRecipes, ...seedSimulationRecipes],
    orders: [], shifts: seedShifts(), clocks: [], cash: [], audits: [], proposals: [],
    planSettings: seedPlanSettings(), planTasks: seedPlanTasks(), incidents: [],
  });
}
export type Action = "menu:read" | "order:create" | "order:read" | "order:advance" | "stock:read" | "stock:write" | "staff:read" | "cash:write" | "audit:read" | "plan:read" | "plan:write" | "plan:confirm" | "ops:read";
/** Admin de pruebas: solo el usuario semilla del tenant demo ficticio. */
export const isDemoAdmin = (user: User) => user.id === "admin-demo" && user.tenantId === "tenant-demo" && user.role === "dueno";
export const isSimulationAdmin = (user: User) => user.id === "admin-simulacion" && user.tenantId === SIM_TENANT_ID && user.role === "dueno";
export function can(user: User, action: Action) {
  if (isDemoAdmin(user) || isSimulationAdmin(user)) return true;
  if (["dueno", "gerente", "encargado"].includes(user.role)) return true;
  if (action === "menu:read") return true;
  if (action === "order:create") return ["quiosco", "caja", "camarero"].includes(user.role);
  if (action === "order:read") return ["quiosco", "caja", "camarero", "cocina"].includes(user.role);
  if (action === "order:advance") return user.role === "cocina";
  if (action === "stock:read") return ["cocina", "caja"].includes(user.role);
  if (action === "staff:read") return user.role !== "quiosco";
  if (action === "cash:write") return user.role === "caja";
  if (action === "plan:read" || action === "plan:confirm") return user.role !== "quiosco";
  if (action === "ops:read") return user.role !== "quiosco";
  return false;
}
export function requireCan(user: User, action: Action) { if (!can(user, action)) throw new Error(`Sin permiso: ${user.role} no puede ${action}`); }
export function formatMoney(cents: number, lang: "es" | "en" = "es") { return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-GB", { style: "currency", currency: "EUR" }).format(cents / 100); }
const sameLocal = (u: User, x: { tenantId: string; localId: string }) => x.tenantId === u.tenantId && x.localId === u.localId;
function audit(state: State, user: User, type: string, detail: string, now = new Date()) { state.audits.push({ id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, actorId: user.id, type, detail, at: now.toISOString() }); }
export function menuWithStock(state: State, user: User): MenuItem[] {
  requireCan(user, "menu:read");
  return state.menu.filter((m) => sameLocal(user, m)).map((m) => {
    const recipe = state.recipes.find((r) => sameLocal(user, r) && r.itemId === m.id);
    const hasStock = !recipe || recipe.lines.every((l) => (state.ingredients.find((i) => sameLocal(user, i) && i.id === l.ingredientId)?.stockMilli ?? 0) >= l.qtyMilli);
    return { ...m, available: m.available && hasStock };
  });
}
function pickupCode(clientOrderId: string) { let hash = 0; for (const c of clientOrderId) hash = (hash * 31 + c.charCodeAt(0)) >>> 0; return `K-${String(1000 + (hash % 9000))}`; }
const DISCOUNT_LIMIT_BPS: Record<Role, number> = { dueno: 10000, gerente: 5000, encargado: 2500, caja: 1000, camarero: 1000, cocina: 0, quiosco: 0 };
export function createOrderInState(state: State, user: User, input: CreateOrderInput, now = new Date()): Order {
  requireCan(user, "order:create");
  const existing = state.orders.find((o) => o.tenantId === user.tenantId && o.clientOrderId === input.clientOrderId);
  if (existing) return existing;
  if (!input.clientOrderId || !input.lines.length) throw new Error("Pedido vacío");
  if (input.channel === "kiosko" && user.role !== "quiosco" && !isDemoAdmin(user)) throw new Error("El canal quiosco es solo para el dispositivo quiosco");
  if (input.channel === "kiosko" && input.paymentMethod !== "tarjeta_simulada") throw new Error("En el quiosco no se acepta efectivo: paga con tarjeta o pide en caja");
  if (input.channel === "tpv" && ["quiosco", "cocina"].includes(user.role) && !isDemoAdmin(user)) throw new Error("El TPV es solo para personal autorizado");
  if (input.channel !== "kiosko" && input.channel !== "tpv") throw new Error("Canal no válido");
  if (input.paymentMethod !== "tarjeta_simulada" && input.paymentMethod !== "efectivo") throw new Error("Pago no válido");
  const openCash = state.cash.find((c) => sameLocal(user, c) && !c.closedAt);
  if (input.paymentMethod === "efectivo" && !openCash) throw new Error("Abre la caja antes de vender en efectivo");
  const menu = menuWithStock(state, user);
  const lines = input.lines.map(({ itemId, qty, modifiers }) => {
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) throw new Error("Cantidad no válida");
    const item = menu.find((m) => m.id === itemId && m.available);
    if (!item) throw new Error(`Plato no disponible o sin stock (86): ${itemId}`);
    const mods: OrderModifiers = modifiers ?? {};
    const labels: string[] = [];
    let unitPriceCents = item.priceCents;
    if (mods.size) {
      if (!item.isMenu) throw new Error("El tamaño solo va en menús");
      if (!(mods.size in MENU_SIZES)) throw new Error("Tamaño no válido");
      unitPriceCents += MENU_SIZES[mods.size].deltaCents; labels.push(`Tamaño ${MENU_SIZES[mods.size].label.es}`);
    } else if (item.isMenu) { mods.size = "mediano"; labels.push("Tamaño Mediano"); }
    if (mods.drink) {
      if (!item.isMenu) throw new Error("La bebida a elegir solo va en menús");
      if (!["refresco", "agua"].includes(mods.drink)) throw new Error("Bebida no válida");
      labels.push(mods.drink === "agua" ? "Bebida: agua" : "Bebida: refresco");
    } else if (item.isMenu) { mods.drink = "refresco"; labels.push("Bebida: refresco"); }
    for (const extra of mods.extras ?? []) {
      const def = MENU_EXTRAS[extra]; if (!def) throw new Error(`Extra no válido: ${extra}`);
      unitPriceCents += def.priceCents; labels.push(`+ ${def.label.es}`);
    }
    for (const rem of mods.remove ?? []) {
      const def = REMOVABLE[rem]; if (!def) throw new Error(`No se puede quitar: ${rem}`);
      labels.push(def.label.es);
    }
    return { itemId, nameEs: item.name.es, station: item.station, qty, unitPriceCents, lineTotalCents: unitPriceCents * qty, allergens: item.allergens, status: "recibido" as OrderStatus, modifiers: mods, modifierLabels: labels };
  });
  const need = new Map<string, number>();
  const addNeed = (id: string, qtyMilli: number) => need.set(id, (need.get(id) ?? 0) + qtyMilli);
  for (const line of lines) {
    const removed = new Set((line.modifiers?.remove ?? []).map((r) => REMOVABLE[r]?.ingredientId).filter(Boolean));
    for (const rl of state.recipes.find((r) => sameLocal(user, r) && r.itemId === line.itemId)?.lines ?? []) {
      if (line.modifiers?.drink === "agua" && rl.ingredientId === "lata") { addNeed("agua", rl.qtyMilli * line.qty); continue; }
      if (removed.has(rl.ingredientId)) continue;
      addNeed(rl.ingredientId, rl.qtyMilli * line.qty);
    }
    if (line.modifiers?.size === "grande") addNeed("patata", 100_000 * line.qty);
    for (const extra of line.modifiers?.extras ?? []) { const def = MENU_EXTRAS[extra]; if (def.ingredientId && def.qtyMilli) addNeed(def.ingredientId, def.qtyMilli * line.qty); }
  }
  for (const [id, qty] of need) { const ingr = state.ingredients.find((i) => sameLocal(user, i) && i.id === id); if (!ingr || ingr.stockMilli < qty) throw new Error(`Sin stock suficiente: ${ingr?.name ?? id}`); }
  const subtotalCents = lines.reduce((s, l) => s + l.lineTotalCents, 0);
  let discount: Discount | undefined; const percentBps = input.discountPercentBps ?? 0;
  if (percentBps) {
    if (!Number.isInteger(percentBps) || percentBps < 0 || percentBps > 10000) throw new Error("Descuento no válido");
    if (!input.discountReason?.trim()) throw new Error("El descuento necesita motivo");
    let approvedBy: string | undefined;
    if (percentBps > DISCOUNT_LIMIT_BPS[user.role]) {
      const approver = state.users.find((u) => sameLocal(user, u) && u.pinHash && u.pinHash === input.approverPinHash && ["dueno", "gerente", "encargado"].includes(u.role));
      if (!approver) throw new Error("Descuento por encima de tu límite: falta PIN de encargado o gerente");
      approvedBy = approver.id;
    }
    discount = { percentBps, amountCents: Math.round(subtotalCents * percentBps / 10000), reason: input.discountReason.trim(), requestedBy: user.id, approvedBy };
  }
  const totalCents = subtotalCents - (discount?.amountCents ?? 0);
  const taxCents = totalCents - Math.round(totalCents / 1.1);
  for (const [id, qty] of need) state.ingredients.find((i) => sameLocal(user, i) && i.id === id)!.stockMilli -= qty;
  const day = now.toISOString().slice(0, 10).replaceAll("-", "");
  const seq = state.orders.filter((o) => sameLocal(user, o) && o.createdAt.startsWith(now.toISOString().slice(0, 10))).length + 1;
  const order: Order = { id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, clientOrderId: input.clientOrderId, pickupCode: pickupCode(input.clientOrderId), ticketNumber: `${day}-${String(seq).padStart(4, "0")}`, channel: input.channel, status: "recibido", lines, subtotalCents, discount, totalCents, taxCents, payment: { method: input.paymentMethod, status: input.paymentMethod === "efectivo" ? "pagado_efectivo" : "pagado_simulado", amountCents: totalCents }, createdBy: user.id, createdAt: now.toISOString(), promisedAt: new Date(now.getTime() + 12 * 60000).toISOString(), cashSessionId: input.paymentMethod === "efectivo" ? openCash?.id : undefined,
    simulation: user.tenantId === SIM_TENANT_ID,
    source: user.tenantId === SIM_TENANT_ID ? "demo-3d" : undefined };
  state.orders.push(order);
  audit(state, user, order.simulation ? "simulacion_pedido_creado" : "pedido_creado",
    `${order.pickupCode} · ticket ${order.ticketNumber} · ${order.lines.map((l) => `${l.qty}× ${l.nameEs}`).join(", ")} · ${order.totalCents} céntimos · pago ${order.payment.status}${order.simulation ? " · SIMULACIÓN" : ""}`, now);
  if (discount) audit(state, user, "descuento", `Ticket ${order.ticketNumber}: -${discount.amountCents} céntimos (${percentBps / 100}%) · ${discount.reason}${discount.approvedBy ? ` · aprobado por ${discount.approvedBy}` : ""}`, now);
  return order;
}
export function ticketText(order: Order) {
  const rows = order.lines.flatMap((l) => [`${l.qty} x ${l.nameEs}  ${formatMoney(l.lineTotalCents)}`, ...(l.modifierLabels ?? []).map((m) => `   · ${m}`)]);
  return ["KANTADO — restaurante demo", `Ticket ${order.ticketNumber} · Recogida ${order.pickupCode}`, new Date(order.createdAt).toLocaleString("es-ES", { timeZone: "Europe/Madrid" }), "------------------------------", ...rows, "------------------------------", `Subtotal ${formatMoney(order.subtotalCents)}`, ...(order.discount ? [`Descuento ${order.discount.percentBps / 100}% (${order.discount.reason}) -${formatMoney(order.discount.amountCents)}`] : []), `TOTAL ${formatMoney(order.totalCents)}`, `IVA incluido ${formatMoney(order.taxCents)}`, `Pago: ${order.payment.method.replaceAll("_", " ")}`, "", "Ticket demo sin validez fiscal. Sin VERI*FACTU."].join("\n");
}
export function adjustStockInState(state: State, user: User, input: { ingredientId: string; deltaMilli: number; type: "entrada" | "merma" | "ajuste"; reason: string }) {
  requireCan(user, "stock:write");
  if (!Number.isInteger(input.deltaMilli) || input.deltaMilli === 0) throw new Error("Cantidad no válida");
  if (!input.reason?.trim()) throw new Error("Falta el motivo");
  if (input.type === "merma" && input.deltaMilli > 0) throw new Error("La merma resta stock");
  if (input.type === "entrada" && input.deltaMilli < 0) throw new Error("La entrada suma stock");
  const ingr = state.ingredients.find((i) => sameLocal(user, i) && i.id === input.ingredientId);
  if (!ingr) throw new Error("Ingrediente no encontrado en este local");
  if (ingr.stockMilli + input.deltaMilli < 0) throw new Error("El stock no puede quedar negativo");
  ingr.stockMilli += input.deltaMilli;
  audit(state, user, input.type, `${ingr.name}: ${input.deltaMilli / 1000} ${ingr.unit} · ${input.reason.trim()}`);
  return ingr;
}
export function staffView(state: State, user: User) {
  requireCan(user, "staff:read");
  const canSeePrivate = ["dueno", "gerente", "encargado"].includes(user.role);
  const employees = state.users.filter((u) => sameLocal(user, u) && u.role !== "quiosco").map((u) => { const pub = publicUser(u); if (!canSeePrivate) { delete pub.email; delete pub.hourlyCostCents; } return pub; });
  const shifts = state.shifts.filter((s) => sameLocal(user, s));
  const clocks = state.clocks.filter((c) => sameLocal(user, c)).slice(-100);
  const now = employees.map((e) => { const last = [...clocks].reverse().find((c) => c.userId === e.id); return { userId: e.id, name: e.name, role: e.role, present: !!last && last.action !== "salida", paused: last?.action === "pausa", station: last && last.action !== "salida" ? last.station : null, since: last?.at ?? null }; });
  return { employees, shifts, clocks, now };
}
export function clockInState(state: State, user: User, input: { action: ClockEvent["action"]; station?: string }, now = new Date()) {
  if (user.role === "quiosco") throw new Error("El quiosco no ficha");
  const last = [...state.clocks].reverse().find((c) => sameLocal(user, c) && c.userId === user.id);
  const present = !!last && last.action !== "salida";
  if (input.action === "entrada" && present) throw new Error("Ya estás dentro");
  if (input.action !== "entrada" && !present) throw new Error("Primero ficha la entrada");
  if (input.action === "pausa" && last?.action === "pausa") throw new Error("Ya estás en pausa");
  if (input.action === "fin_pausa" && last?.action !== "pausa") throw new Error("No estás en pausa");
  const event: ClockEvent = { id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, userId: user.id, action: input.action, station: input.station?.trim() || user.station || "sala", at: now.toISOString() };
  state.clocks.push(event); return event;
}
export function cashView(state: State, user: User) {
  requireCan(user, "cash:write");
  const open = state.cash.find((c) => sameLocal(user, c) && !c.closedAt);
  const closed = state.cash.filter((c) => sameLocal(user, c) && c.closedAt).slice(-10).reverse();
  return { open: open ? { id: open.id, openedBy: open.openedBy, openedAt: open.openedAt, floatCents: open.floatCents } : null, closed };
}
export function openCashInState(state: State, user: User, floatCents: number, now = new Date()) {
  requireCan(user, "cash:write");
  if (!Number.isInteger(floatCents) || floatCents < 0) throw new Error("Fondo no válido");
  if (state.cash.some((c) => sameLocal(user, c) && !c.closedAt)) throw new Error("Ya hay una caja abierta");
  const session: CashSession = { id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, openedBy: user.id, openedAt: now.toISOString(), floatCents };
  state.cash.push(session); audit(state, user, "caja_apertura", `Fondo ${floatCents} céntimos`, now); return session;
}
export function closeCashInState(state: State, user: User, countedCents: number, now = new Date()) {
  requireCan(user, "cash:write");
  if (!Number.isInteger(countedCents) || countedCents < 0) throw new Error("Conteo no válido");
  const session = state.cash.find((c) => sameLocal(user, c) && !c.closedAt);
  if (!session) throw new Error("No hay caja abierta");
  const cashSales = state.orders.filter((o) => sameLocal(user, o) && o.payment.method === "efectivo" && (o.cashSessionId ? o.cashSessionId === session.id : o.createdAt >= session.openedAt)).reduce((s, o) => s + o.totalCents, 0);
  session.expectedCents = session.floatCents + cashSales; session.countedCents = countedCents; session.differenceCents = countedCents - session.expectedCents;
  session.closedBy = user.id; session.closedAt = now.toISOString();
  audit(state, user, "caja_cierre", `Contado ${countedCents}, esperado ${session.expectedCents}, diferencia ${session.differenceCents} céntimos`, now);
  return session;
}
export function nextStatus(status: OrderStatus): OrderStatus { return status === "recibido" ? "preparando" : status === "preparando" ? "listo" : "entregado"; }
export function advanceOrderInState(state: State, user: User, orderId: string, station?: string): Order {
  requireCan(user, "order:advance");
  const order = state.orders.find((o) => o.id === orderId && sameLocal(user, o));
  if (!order) throw new Error("Pedido no encontrado en este local");
  for (const line of order.lines) line.status ??= order.status;
  const target = station?.trim() || user.station || "";
  if (target === "pase") {
    if (!order.lines.every((l) => l.status === "listo" || l.status === "entregado")) throw new Error("Aún faltan estaciones por terminar");
    for (const line of order.lines) line.status = "entregado";
  } else {
    const lines = order.lines.filter((l) => l.station === target);
    if (!lines.length) throw new Error(`Este pedido no tiene nada en la estación ${target || "sin estación"}`);
    if (lines.some((l) => l.status === "recibido")) { for (const l of lines) if (l.status === "recibido") l.status = "preparando"; }
    else if (lines.some((l) => l.status === "preparando")) { for (const l of lines) if (l.status === "preparando") l.status = "listo"; }
    else throw new Error(`La estación ${target} ya terminó este pedido`);
  }
  order.status = order.lines.every((l) => l.status === "entregado") ? "entregado" : order.lines.every((l) => l.status === "listo" || l.status === "entregado") ? "listo" : order.lines.some((l) => l.status === "preparando" || l.status === "listo") ? "preparando" : "recibido";
  audit(state, user, order.simulation ? "simulacion_pedido_avance" : "pedido_avance",
    `${order.pickupCode} · estación ${target} · estado ${order.status}${order.simulation ? " · SIMULACIÓN" : ""}`);
  return order;
}

// ---- MCP de gerente: consultar / proponer / cambiar con confirmación ----
export function requireManager(user: User) { if (!["dueno", "gerente"].includes(user.role)) throw new Error("El MCP de gerente es solo para dueño o gerente"); }
const madridDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
export function salesSummaryInState(state: State, user: User, date?: string) {
  requireManager(user);
  const day = date?.trim() || madridDate(new Date().toISOString());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Fecha no válida, usa AAAA-MM-DD");
  const orders = state.orders.filter((o) => sameLocal(user, o) && madridDate(o.createdAt) === day);
  const sum = (fn: (o: Order) => number) => orders.reduce((a, o) => a + fn(o), 0);
  const by = (key: (o: Order) => string) => Object.fromEntries([...new Set(orders.map(key))].map((k) => [k, { pedidos: orders.filter((o) => key(o) === k).length, totalCentimos: orders.filter((o) => key(o) === k).reduce((a, o) => a + o.totalCents, 0) }]));
  const items = new Map<string, { nombre: string; cantidad: number; totalCentimos: number }>();
  for (const o of orders) for (const l of o.lines) { const x = items.get(l.itemId) ?? { nombre: l.nameEs, cantidad: 0, totalCentimos: 0 }; x.cantidad += l.qty; x.totalCentimos += l.lineTotalCents; items.set(l.itemId, x); }
  const totalCentimos = sum((o) => o.totalCents);
  return { fecha: day, moneda: "EUR", pedidos: orders.length, totalCentimos, total: formatMoney(totalCentimos), ticketMedioCentimos: orders.length ? Math.round(totalCentimos / orders.length) : 0, ivaIncluidoCentimos: sum((o) => o.taxCents), descuentosCentimos: sum((o) => o.discount?.amountCents ?? 0), porCanal: by((o) => o.channel), porPago: by((o) => o.payment.method), porEstado: by((o) => o.status), platosMasVendidos: [...items.values()].sort((a, b) => b.cantidad - a.cantidad).slice(0, 10) };
}
export function proposeMenuChangeInState(state: State, user: User, input: { itemId: string; priceCents?: number; available?: boolean; reason: string }, now = new Date()): MenuChangeProposal {
  requireManager(user);
  if (!input.reason?.trim()) throw new Error("El cambio necesita motivo");
  if (input.priceCents === undefined && input.available === undefined) throw new Error("Di qué cambia: precio o disponibilidad");
  if (input.priceCents !== undefined && (!Number.isInteger(input.priceCents) || input.priceCents < 0 || input.priceCents > 100_000)) throw new Error("Precio no válido en céntimos enteros");
  const item = state.menu.find((m) => sameLocal(user, m) && m.id === input.itemId);
  if (!item) throw new Error("Plato no encontrado en este local");
  if (input.priceCents === item.priceCents && input.available === undefined) throw new Error("Ese ya es el precio actual");
  if (input.available === item.available && input.priceCents === undefined) throw new Error("Esa ya es la disponibilidad actual");
  const proposal: MenuChangeProposal = { id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, actorId: user.id, itemId: item.id, itemName: item.name.es, reason: input.reason.trim(), oldPriceCents: item.priceCents, newPriceCents: input.priceCents, oldAvailable: item.available, newAvailable: input.available, status: "pendiente", createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 24 * 3600_000).toISOString() };
  state.proposals.push(proposal);
  audit(state, user, "mcp_propuesta_carta", `${item.name.es}: precio ${item.priceCents}→${input.priceCents ?? item.priceCents} céntimos, disponible ${item.available}→${input.available ?? item.available} · ${proposal.reason} · propuesta ${proposal.id}`, now);
  return proposal;
}
export function confirmMenuChangeInState(state: State, user: User, proposalId: string, confirmation: string, now = new Date()): MenuChangeProposal {
  requireManager(user);
  if (confirmation !== "CONFIRMO") throw new Error("Falta confirmación explícita: escribe CONFIRMO tras enseñar el cambio al gerente");
  const proposal = state.proposals.find((x) => sameLocal(user, x) && x.id === proposalId);
  if (!proposal) throw new Error("Propuesta no encontrada en este local");
  if (proposal.status !== "pendiente") throw new Error(`La propuesta ya está ${proposal.status}`);
  if (proposal.expiresAt < now.toISOString()) throw new Error("La propuesta caducó: propón el cambio otra vez");
  const item = state.menu.find((m) => sameLocal(user, m) && m.id === proposal.itemId);
  if (!item) throw new Error("Plato no encontrado en este local");
  if (item.priceCents !== proposal.oldPriceCents || item.available !== proposal.oldAvailable) throw new Error("La carta cambió desde la propuesta: propón el cambio otra vez con el valor actual");
  if (proposal.newPriceCents !== undefined) item.priceCents = proposal.newPriceCents;
  if (proposal.newAvailable !== undefined) item.available = proposal.newAvailable;
  proposal.status = "aplicada"; proposal.resolvedAt = now.toISOString(); proposal.resolvedBy = user.id;
  audit(state, user, "mcp_cambio_carta", `${item.name.es}: precio ${proposal.oldPriceCents}→${item.priceCents} céntimos, disponible ${proposal.oldAvailable}→${item.available} · ${proposal.reason} · propuesta ${proposal.id}`, now);
  return proposal;
}
export function rejectMenuChangeInState(state: State, user: User, proposalId: string, now = new Date()): MenuChangeProposal {
  requireManager(user);
  const proposal = state.proposals.find((x) => sameLocal(user, x) && x.id === proposalId);
  if (!proposal) throw new Error("Propuesta no encontrada en este local");
  if (proposal.status !== "pendiente") throw new Error(`La propuesta ya está ${proposal.status}`);
  proposal.status = "rechazada"; proposal.resolvedAt = now.toISOString(); proposal.resolvedBy = user.id;
  audit(state, user, "mcp_propuesta_rechazada", `${proposal.itemName} · propuesta ${proposal.id}`, now);
  return proposal;
}
export function recordAuditInState(state: State, user: User, type: string, detail: string) { audit(state, user, type, detail); }

export function simulationViewInState(state: State) {
  const sim = { tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID };
  const orders = state.orders.filter((o) => o.tenantId === sim.tenantId && o.localId === sim.localId).slice().reverse();
  return {
    tenantId: SIM_TENANT_ID, localId: SIM_LOCAL_ID, simulation: true,
    orders,
    audits: state.audits.filter((a) => a.tenantId === sim.tenantId && a.localId === sim.localId).slice().reverse(),
    ingredients: state.ingredients.filter((i) => i.tenantId === sim.tenantId && i.localId === sim.localId),
    cash: state.cash.filter((c) => c.tenantId === sim.tenantId && c.localId === sim.localId),
    staff: state.users.filter((u) => u.tenantId === sim.tenantId && u.localId === sim.localId).map(publicUser),
    planning: (() => { const admin = state.users.find((u) => u.id === "admin-simulacion"); return admin ? planningViewInState(state, admin) : null; })(),
    incidents: (state.incidents ?? []).filter((i) => i.tenantId === sim.tenantId && i.localId === sim.localId),
    // Solo tenant simulación desde el último reset: reset borra sus pedidos.
    salesCents: orders.reduce((sum, order) => sum + order.totalCents, 0),
    delivered: orders.filter((order) => order.status === "entregado").length,
    active: orders.filter((order) => order.status !== "entregado").length,
  };
}
export function resetSimulationInState(state: State, actor: User) {
  if (!isSimulationAdmin(actor) && !isDemoAdmin(actor)) throw new Error("Solo el admin puede reiniciar la simulación");
  const isSim = (x: { tenantId: string; localId?: string }) => x.tenantId === SIM_TENANT_ID && x.localId === SIM_LOCAL_ID;
  const removedOrders = state.orders.filter(isSim).length;
  state.orders = state.orders.filter((x) => !isSim(x));
  state.clocks = state.clocks.filter((x) => !isSim(x));
  state.cash = state.cash.filter((x) => !isSim(x));
  state.audits = state.audits.filter((x) => !isSim(x));
  state.proposals = state.proposals.filter((x) => !isSim(x));
  state.planTasks = [...(state.planTasks ?? []).filter((x) => !isSim(x)), ...seedPlanTasks().filter(isSim)];
  state.incidents = (state.incidents ?? []).filter((x) => !isSim(x));
  state.planSettings = [...(state.planSettings ?? []).filter((x) => !isSim(x)), ...seedPlanSettings().filter(isSim)];
  state.menu = [...state.menu.filter((x) => !isSim(x)), ...structuredClone(seedSimulationMenu)];
  state.ingredients = [...state.ingredients.filter((x) => !isSim(x)), ...structuredClone(seedSimulationIngredients)];
  state.recipes = [...state.recipes.filter((x) => !isSim(x)), ...structuredClone(seedSimulationRecipes)];
  state.shifts = [...state.shifts.filter((x) => !isSim(x)), ...seedShifts().filter(isSim)];
  const admin = state.users.find((u) => u.id === "admin-simulacion") ?? actor;
  audit(state, admin, "simulacion_reset", `Simulación reiniciada por ${actor.id}: ${removedOrders} pedidos borrados solo del tenant simulación`);
  return { removedOrders, ...simulationViewInState(state) };
}

// ---- Planificación jornada y operación diaria ----
const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const minutesOf = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
export function ensurePlanningInState(state: State, user: User, date = madridDate(new Date().toISOString())) {
  state.planSettings ??= [];
  state.planTasks ??= [];
  state.incidents ??= [];
  if (!state.planSettings.some((x) => sameLocal(user, x))) {
    state.planSettings.push({ ...seedPlanSettings()[0], id: `planificacion-${user.localId}`, tenantId: user.tenantId, localId: user.localId });
  }
  if (!state.planTasks.some((x) => sameLocal(user, x) && x.date === date)) {
    const seeded = seedPlanTasks(date).filter((x) => x.tenantId === user.tenantId && x.localId === user.localId);
    if (seeded.length) state.planTasks.push(...seeded);
    else {
      // Tenant nuevo: misma plantilla, responsables por rol del propio local.
      for (const task of seedPlanTasks(date).filter((x) => x.tenantId === "tenant-demo")) {
        const owner = planOwner(user.tenantId, task.ownerLabel);
        state.planTasks.push({ ...task, id: `tarea-${user.localId}-${date}-${task.templateId}`, tenantId: user.tenantId, localId: user.localId, ...owner });
      }
    }
  }
}
export function planningViewInState(state: State, user: User, date = madridDate(new Date().toISOString())) {
  requireCan(user, "plan:read");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Fecha no válida, usa AAAA-MM-DD");
  ensurePlanningInState(state, user, date);
  const settings = state.planSettings.find((x) => sameLocal(user, x))!;
  const tasks = state.planTasks.filter((x) => sameLocal(user, x) && x.date === date)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title));
  const employees = state.users.filter((u) => sameLocal(user, u) && u.role !== "quiosco").map(publicUser);
  return {
    date, settings, tasks, employees,
    summary: {
      total: tasks.filter((t) => t.status !== "cancelada").length,
      done: tasks.filter((t) => t.status === "hecha").length,
      inProgress: tasks.filter((t) => t.status === "en_curso").length,
      incidents: tasks.filter((t) => t.status === "incidencia").length,
      mine: tasks.filter((t) => t.ownerId === user.id && t.status !== "hecha" && t.status !== "cancelada").length,
    },
    canWrite: ["dueno", "gerente", "encargado"].includes(user.role),
    me: publicUser(user),
  };
}
export function savePlanSettingsInState(state: State, user: User, input: Partial<PlanSettings>) {
  requireCan(user, "plan:write");
  ensurePlanningInState(state, user);
  const settings = state.planSettings.find((x) => sameLocal(user, x))!;
  for (const key of ["openTime", "closeTime", "lastOrderTime"] as const) {
    if (input[key] !== undefined && !validTime(String(input[key]))) throw new Error(`Hora no válida: ${key}`);
  }
  const next = { ...settings, ...input, id: settings.id, tenantId: user.tenantId, localId: user.localId };
  if (minutesOf(next.openTime) >= minutesOf(next.closeTime)) throw new Error("La apertura debe ser antes del cierre");
  if (minutesOf(next.lastOrderTime) > minutesOf(next.closeTime)) throw new Error("Últimos pedidos no puede pasar del cierre");
  for (const key of ["foodCostPercent", "rentHourCents", "energyHourCents", "consumablesHourCents", "cardCommissionPercent", "baseOrdersPerHour"] as const) {
    if (!Number.isFinite(next[key]) || next[key] < 0) throw new Error(`Supuesto no válido: ${key}`);
  }
  Object.assign(settings, next);
  audit(state, user, "planificacion_horario", `Jornada ${settings.openTime}-${settings.closeTime} · últimos pedidos ${settings.lastOrderTime}`);
  return settings;
}
export function upsertPlanTaskInState(state: State, user: User, input: Partial<DayPlanTask> & { title: string; startTime: string }, now = new Date()) {
  requireCan(user, "plan:write");
  const date = input.date || madridDate(now.toISOString());
  ensurePlanningInState(state, user, date);
  if (!input.title?.trim()) throw new Error("La tarea necesita título");
  if (!validTime(input.startTime)) throw new Error("Hora de tarea no válida");
  const durationMinutes = Math.round(input.durationMinutes ?? 15);
  if (durationMinutes < 1 || durationMinutes > 720) throw new Error("Duración no válida");
  const owner = state.users.find((u) => sameLocal(user, u) && u.id === input.ownerId && u.role !== "quiosco");
  if (!owner) throw new Error("Responsable no encontrado en este local");
  const existing = input.id ? state.planTasks.find((x) => sameLocal(user, x) && x.id === input.id) : undefined;
  if (input.id && !existing) throw new Error("Tarea no encontrada en este local");
  const task: DayPlanTask = existing ?? {
    id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId, date,
    startTime: input.startTime, durationMinutes, title: input.title.trim(), category: input.category?.trim() || "servicio",
    ownerId: owner.id, ownerLabel: owner.name, status: "pendiente", createdBy: user.id, updatedAt: now.toISOString(),
  };
  Object.assign(task, {
    date, startTime: input.startTime, durationMinutes, title: input.title.trim(),
    category: input.category?.trim() || task.category, ownerId: owner.id, ownerLabel: input.ownerLabel?.trim() || owner.name,
    status: input.status ?? task.status, note: input.note?.trim() || undefined, updatedAt: now.toISOString(),
  });
  if (!existing) state.planTasks.push(task);
  audit(state, user, existing ? "planificacion_tarea_editada" : "planificacion_tarea_creada",
    `${date} ${task.startTime} · ${task.title} · responsable ${task.ownerLabel} · ${task.category}`, now);
  return task;
}
export function confirmPlanTaskInState(state: State, user: User, taskId: string, status: PlanTaskStatus, note?: string, now = new Date()) {
  requireCan(user, "plan:confirm");
  ensurePlanningInState(state, user);
  const task = state.planTasks.find((x) => sameLocal(user, x) && x.id === taskId);
  if (!task) throw new Error("Tarea no encontrada en este local");
  const canConfirmAny = ["dueno", "gerente", "encargado"].includes(user.role);
  if (!canConfirmAny && task.ownerId !== user.id) throw new Error("Solo el responsable o un encargado puede confirmar esta tarea");
  if (!["pendiente", "en_curso", "hecha", "incidencia"].includes(status)) throw new Error("Estado no válido");
  task.status = status;
  task.confirmedBy = user.id;
  task.confirmedAt = now.toISOString();
  task.note = note?.trim() || task.note;
  task.updatedAt = now.toISOString();
  audit(state, user, "planificacion_tarea_confirmada", `${task.date} ${task.startTime} · ${task.title} · ${status} · confirma ${user.name}${task.note ? ` · ${task.note}` : ""}`, now);
  return task;
}
export function createIncidentInState(state: State, user: User, input: { title: string; category?: string; severity?: OperationIncident["severity"]; note?: string }, now = new Date()) {
  requireCan(user, "plan:confirm");
  if (!input.title?.trim()) throw new Error("La incidencia necesita título");
  ensurePlanningInState(state, user);
  const incident: OperationIncident = {
    id: crypto.randomUUID(), tenantId: user.tenantId, localId: user.localId,
    title: input.title.trim(), category: input.category?.trim() || "operación",
    severity: input.severity ?? "media", status: "abierta", createdBy: user.id,
    createdAt: now.toISOString(), note: input.note?.trim() || undefined,
  };
  state.incidents.push(incident);
  audit(state, user, "incidencia_abierta", `${incident.title} · ${incident.category} · gravedad ${incident.severity}`, now);
  return incident;
}
export function resolveIncidentInState(state: State, user: User, incidentId: string, note?: string, now = new Date()) {
  requireCan(user, "plan:confirm");
  const incident = (state.incidents ?? []).find((x) => sameLocal(user, x) && x.id === incidentId);
  if (!incident) throw new Error("Incidencia no encontrada en este local");
  incident.status = "resuelta"; incident.resolvedBy = user.id; incident.resolvedAt = now.toISOString();
  incident.note = note?.trim() || incident.note;
  audit(state, user, "incidencia_resuelta", `${incident.title}${incident.note ? ` · ${incident.note}` : ""}`, now);
  return incident;
}
export function operationsViewInState(state: State, user: User, now = new Date()) {
  requireCan(user, "ops:read");
  const date = madridDate(now.toISOString());
  const planning = planningViewInState(state, user, date);
  const settings = planning.settings;
  const ordersToday = state.orders.filter((o) => sameLocal(user, o) && madridDate(o.createdAt) === date);
  const active = ordersToday.filter((o) => o.status !== "entregado");
  const madridNow = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const nowMinutes = minutesOf(madridNow);
  const openMinutes = minutesOf(settings.openTime), closeMinutes = minutesOf(settings.closeTime);
  const elapsedHours = Math.max(0, Math.min(closeMinutes, nowMinutes) - openMinutes) / 60;
  const dayHours = (closeMinutes - openMinutes) / 60;
  const salesCents = ordersToday.reduce((sum, o) => sum + o.totalCents, 0);
  const cashCents = ordersToday.filter((o) => o.payment.method === "efectivo").reduce((sum, o) => sum + o.totalCents, 0);
  const cardCents = salesCents - cashCents;
  const netSalesCents = Math.round(salesCents / 1.1);
  const foodCents = Math.round(netSalesCents * settings.foodCostPercent / 100);
  const commissionCents = Math.round(cardCents * settings.cardCommissionPercent / 100);
  const shiftsToday = state.shifts.filter((s) => sameLocal(user, s) && s.date === date);
  const laborCents = Math.round(shiftsToday.reduce((sum, shift) => {
    const employee = state.users.find((u) => u.id === shift.userId);
    const hours = Math.max(0, Math.min(closeMinutes, minutesOf(shift.end)) - Math.max(openMinutes, minutesOf(shift.start))) / 60;
    return sum + hours * (employee?.hourlyCostCents ?? 0);
  }, 0));
  const fixedCents = Math.round(elapsedHours * (settings.rentHourCents + settings.energyHourCents + settings.consumablesHourCents));
  const resultCents = netSalesCents - foodCents - commissionCents - laborCents - fixedCents;
  const lowStock = state.ingredients.filter((i) => sameLocal(user, i) && i.stockMilli <= i.minMilli)
    .map((i) => ({ id: i.id, name: i.name, unit: i.unit, stock: i.stockMilli / 1000, minimum: i.minMilli / 1000, suggestedOrder: Math.max(0, (i.minMilli * 3 - i.stockMilli) / 1000) }));
  const overdueTasks = planning.tasks.filter((t) => t.status !== "hecha" && t.status !== "cancelada" && minutesOf(t.startTime) + t.durationMinutes < nowMinutes);
  const openIncidents = (state.incidents ?? []).filter((i) => sameLocal(user, i) && i.status === "abierta");
  const stationQueues = Object.fromEntries([...new Set(active.flatMap((o) => o.lines.map((l) => l.station)))].map((station) => [
    station, active.filter((o) => o.lines.some((l) => l.station === station && l.status !== "listo" && l.status !== "entregado")).length,
  ]));
  const oldestActiveMinutes = active.length ? Math.max(...active.map((o) => (now.getTime() - new Date(o.createdAt).getTime()) / 60000)) : 0;
  const alerts: string[] = [];
  if (oldestActiveMinutes > 12) alerts.push(`Espera: pedido activo más antiguo ${Math.round(oldestActiveMinutes)} min`);
  for (const [station, count] of Object.entries(stationQueues)) if (count >= 5) alerts.push(`Cola ${station}: ${count} pedidos`);
  if (lowStock.length) alerts.push(`Stock mínimo: ${lowStock.map((i) => i.name).join(", ")}`);
  if (overdueTasks.length) alerts.push(`Tareas vencidas sin confirmar: ${overdueTasks.length}`);
  if (openIncidents.length) alerts.push(`Incidencias abiertas: ${openIncidents.length}`);
  const forecast = Array.from({ length: Math.ceil(dayHours) }, (_, i) => {
    const hour = Math.floor(openMinutes / 60) + i;
    const elapsed = (hour - 12) * 3600;
    const expectedOrders = Math.round(settings.baseOrdersPerHour * demandFactor(elapsed));
    const staff = shiftsToday.filter((s) => minutesOf(s.start) <= hour * 60 && minutesOf(s.end) > hour * 60).length;
    return { hour: `${String(hour).padStart(2, "0")}:00`, expectedOrders, staff, recommendation: expectedOrders >= 18 && staff < 6 ? "Refuerzo" : expectedOrders <= 6 && staff > 4 ? "Descansos/limpieza" : "Equipo suficiente" };
  }).filter((x) => minutesOf(x.hour) < closeMinutes);
  return {
    date, now: madridNow, phase: nowMinutes < openMinutes ? "Antes de abrir" : nowMinutes >= closeMinutes ? "Cerrado" : nowMinutes >= minutesOf(settings.lastOrderTime) ? "Últimos pedidos/cierre" : "Servicio",
    settings, alerts, stationQueues, oldestActiveMinutes: Math.round(oldestActiveMinutes),
    lowStock, supplierOrder: lowStock.filter((i) => i.suggestedOrder > 0),
    incidents: openIncidents, overdueTasks,
    forecast,
    profitability: { salesCents, cashCents, cardCents, netSalesCents, foodCents, commissionCents, laborCents, fixedCents, resultCents, elapsedHours, dayHours, orders: ordersToday.length, delivered: ordersToday.filter((o) => o.status === "entregado").length },
    closing: {
      tasksDone: planning.summary.done, tasksTotal: planning.summary.total,
      openOrders: active.length, openIncidents: openIncidents.length, lowStock: lowStock.length,
      cashOpen: state.cash.some((c) => sameLocal(user, c) && !c.closedAt),
      ready: active.length === 0 && openIncidents.length === 0 && planning.summary.done >= planning.summary.total,
    },
  };
}
export function createSupplierTaskInState(state: State, user: User, now = new Date()) {
  requireCan(user, "plan:write");
  const ops = operationsViewInState(state, user, now);
  if (!ops.supplierOrder.length) throw new Error("No hay stock bajo mínimo para pedir");
  const detail = ops.supplierOrder.map((i) => `${i.name} ${i.suggestedOrder} ${i.unit}`).join(", ");
  const task = upsertPlanTaskInState(state, user, {
    title: `Pedido proveedor: ${detail}`, startTime: ops.now, durationMinutes: 20,
    category: "stock", ownerId: user.id, ownerLabel: user.name, note: "Sugerido por stock mínimo; revisar antes de enviar al proveedor",
  }, now);
  audit(state, user, "pedido_proveedor_sugerido", detail, now);
  return { task, supplierOrder: ops.supplierOrder };
}


export interface Store {
  userById(id: string): Promise<User | null>; userByEmail(email: string): Promise<User | null>;
  menu(user: User): Promise<MenuItem[]>; createOrder(user: User, input: CreateOrderInput): Promise<Order>;
  orders(user: User): Promise<Order[]>; advance(user: User, orderId: string, station?: string): Promise<Order>;
  inventory(user: User): Promise<{ ingredients: Ingredient[]; recipes: Recipe[]; menu: MenuItem[] }>;
  adjustStock(user: User, input: Parameters<typeof adjustStockInState>[2]): Promise<Ingredient>;
  staff(user: User): Promise<ReturnType<typeof staffView>>; clock(user: User, input: { action: ClockEvent["action"]; station?: string }): Promise<ClockEvent>;
  cash(user: User): Promise<ReturnType<typeof cashView>>; openCash(user: User, floatCents: number): Promise<CashSession>; closeCash(user: User, countedCents: number): Promise<CashSession>;
  audits(user: User): Promise<AuditEvent[]>;
  salesSummary(user: User, date?: string): Promise<ReturnType<typeof salesSummaryInState>>;
  proposeMenuChange(user: User, input: Parameters<typeof proposeMenuChangeInState>[2]): Promise<MenuChangeProposal>;
  confirmMenuChange(user: User, proposalId: string, confirmation: string): Promise<MenuChangeProposal>;
  rejectMenuChange(user: User, proposalId: string): Promise<MenuChangeProposal>;
  recordAudit(user: User, type: string, detail: string): Promise<void>;
  planning(user: User, date?: string): Promise<ReturnType<typeof planningViewInState>>;
  savePlanSettings(user: User, input: Partial<PlanSettings>): Promise<PlanSettings>;
  upsertPlanTask(user: User, input: Parameters<typeof upsertPlanTaskInState>[2]): Promise<DayPlanTask>;
  confirmPlanTask(user: User, taskId: string, status: PlanTaskStatus, note?: string): Promise<DayPlanTask>;
  createIncident(user: User, input: Parameters<typeof createIncidentInState>[2]): Promise<OperationIncident>;
  resolveIncident(user: User, incidentId: string, note?: string): Promise<OperationIncident>;
  operations(user: User): Promise<ReturnType<typeof operationsViewInState>>;
  createSupplierTask(user: User): Promise<ReturnType<typeof createSupplierTaskInState>>;
  simulation(): Promise<ReturnType<typeof simulationViewInState>>;
  resetSimulation(actor: User): Promise<ReturnType<typeof resetSimulationInState>>;
}
export class MemoryStore implements Store {
  state: State = seedState();
  async userById(id: string) { return this.state.users.find((u) => u.id === id) ?? null; }
  async userByEmail(email: string) { return this.state.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null; }
  async menu(user: User) { return menuWithStock(this.state, user); }
  async createOrder(user: User, input: CreateOrderInput) { return createOrderInState(this.state, user, input); }
  async orders(user: User) { requireCan(user, "order:read"); return this.state.orders.filter((o) => sameLocal(user, o)).slice().reverse(); }
  async advance(user: User, orderId: string, station?: string) { return advanceOrderInState(this.state, user, orderId, station); }
  async inventory(user: User) { requireCan(user, "stock:read"); return { ingredients: this.state.ingredients.filter((i) => sameLocal(user, i)), recipes: this.state.recipes.filter((r) => sameLocal(user, r)), menu: menuWithStock(this.state, user) }; }
  async adjustStock(user: User, input: Parameters<typeof adjustStockInState>[2]) { return adjustStockInState(this.state, user, input); }
  async staff(user: User) { return staffView(this.state, user); }
  async clock(user: User, input: { action: ClockEvent["action"]; station?: string }) { return clockInState(this.state, user, input); }
  async cash(user: User) { return cashView(this.state, user); }
  async openCash(user: User, floatCents: number) { return openCashInState(this.state, user, floatCents); }
  async closeCash(user: User, countedCents: number) { return closeCashInState(this.state, user, countedCents); }
  async audits(user: User) { requireCan(user, "audit:read"); return this.state.audits.filter((a) => sameLocal(user, a)).slice().reverse(); }
  async salesSummary(user: User, date?: string) { return salesSummaryInState(this.state, user, date); }
  async proposeMenuChange(user: User, input: Parameters<typeof proposeMenuChangeInState>[2]) { return proposeMenuChangeInState(this.state, user, input); }
  async confirmMenuChange(user: User, proposalId: string, confirmation: string) { return confirmMenuChangeInState(this.state, user, proposalId, confirmation); }
  async rejectMenuChange(user: User, proposalId: string) { return rejectMenuChangeInState(this.state, user, proposalId); }
  async recordAudit(user: User, type: string, detail: string) { recordAuditInState(this.state, user, type, detail); }
  async planning(user: User, date?: string) { return planningViewInState(this.state, user, date); }
  async savePlanSettings(user: User, input: Partial<PlanSettings>) { return savePlanSettingsInState(this.state, user, input); }
  async upsertPlanTask(user: User, input: Parameters<typeof upsertPlanTaskInState>[2]) { return upsertPlanTaskInState(this.state, user, input); }
  async confirmPlanTask(user: User, taskId: string, status: PlanTaskStatus, note?: string) { return confirmPlanTaskInState(this.state, user, taskId, status, note); }
  async createIncident(user: User, input: Parameters<typeof createIncidentInState>[2]) { return createIncidentInState(this.state, user, input); }
  async resolveIncident(user: User, incidentId: string, note?: string) { return resolveIncidentInState(this.state, user, incidentId, note); }
  async operations(user: User) { return operationsViewInState(this.state, user); }
  async createSupplierTask(user: User) { return createSupplierTaskInState(this.state, user); }
  async simulation() { return simulationViewInState(this.state); }
  async resetSimulation(actor: User) { return resetSimulationInState(this.state, actor); }
}
