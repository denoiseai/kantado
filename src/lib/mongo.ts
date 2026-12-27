import { MongoClient, type Db } from "mongodb";
import { adjustStockInState, cashView, clockInState, closeCashInState, createOrderInState, menuWithStock, advanceOrderInState, openCashInState, requireCan, seedIngredients, seedMenu, seedRecipes, seedShifts, seedSimulationIngredients, seedSimulationMenu, seedSimulationRecipes, seedUsers, seedPlanSettings, seedPlanTasks, planningViewInState, savePlanSettingsInState, upsertPlanTaskInState, confirmPlanTaskInState, createIncidentInState, resolveIncidentInState, operationsViewInState, createSupplierTaskInState, staffView, salesSummaryInState, proposeMenuChangeInState, confirmMenuChangeInState, rejectMenuChangeInState, recordAuditInState, resetSimulationInState, simulationViewInState, type CreateOrderInput, type MenuChangeProposal, type PlanSettings, type PlanTaskStatus, type Order, type State, type Store, type User } from "./domain";
import { applyStatePlan, planStateSave, StateConflictError, STATE_COLLECTIONS, versionKey, type CollectionName } from "./mongo-state";

let clientPromise: Promise<MongoClient> | undefined;
let initPromise: Promise<void> | undefined;
const COLLECTIONS: CollectionName[] = ["users", "menuItems", "ingredients", "recipes", "orders", "shifts", "clocks", "cash", "audits", "proposals", "planSettings", "planTasks", "incidents"];

async function connect() {
  clientPromise ??= new MongoClient(process.env.MONGODB_URI!).connect();
  const client = await clientPromise;
  const database = client.db(process.env.MONGODB_DB || "kantado");
  initPromise ??= initialize(database).catch((error) => { initPromise = undefined; throw error; });
  await initPromise;
  return { client, database };
}

async function initialize(database: Db) {
  for (const name of COLLECTIONS) {
    await database.collection(name).createIndex({ tenantId: 1, localId: 1, id: 1 }, { unique: true });
  }
  // Idempotencia de pedido y ticket único por local: la base rechaza duplicados
  // aunque dos puestos escriban a la vez; el perdedor compensa y reintenta.
  await database.collection("orders").createIndex({ tenantId: 1, clientOrderId: 1 }, { unique: true });
  try {
    await database.collection("orders").createIndex(
      { tenantId: 1, localId: 1, ticketNumber: 1 },
      { unique: true, name: "ticket_unico_por_local" },
    );
  } catch (error) {
    // Datos demo anteriores con tickets repetidos: no tumbar la demo, pero avisar.
    console.error("KANTADO: no se pudo crear índice de ticket único", error);
  }
  try {
    // Una sola caja abierta por local, también con escrituras simultáneas.
    await database.collection("cash").createIndex(
      { tenantId: 1, localId: 1 },
      { unique: true, name: "una_caja_abierta_por_local", partialFilterExpression: { closedAt: { $exists: false } } },
    );
  } catch (error) {
    console.error("KANTADO: no se pudo crear índice de caja única abierta", error);
  }
  await database.collection("users").createIndex({ email: 1 }, { sparse: true });
  // Semilla idempotente: crea lo que falte sin pisar stock ni pedidos existentes.
  const seed: Record<string, { id: string; tenantId: string }[]> = {
    users: seedUsers,
    menuItems: [...seedMenu, ...seedSimulationMenu],
    ingredients: [...seedIngredients, ...seedSimulationIngredients],
    recipes: [...seedRecipes, ...seedSimulationRecipes],
    shifts: seedShifts(),
    planSettings: seedPlanSettings(),
    planTasks: seedPlanTasks(),
  };
  for (const [name, docs] of Object.entries(seed)) for (const doc of docs)
    await database.collection(name).updateOne({ tenantId: doc.tenantId, id: doc.id }, { $setOnInsert: { ...doc, _v: 0 } }, { upsert: true });
}

async function loadState(database: Db): Promise<{ state: State; versions: Map<string, number | undefined> }> {
  const versions = new Map<string, number | undefined>();
  const byCollection = new Map<string, unknown[]>();
  await Promise.all(STATE_COLLECTIONS.map(async ({ name }) => {
    const docs = await database.collection(name).find({}).toArray();
    byCollection.set(name, docs.map((doc) => {
      const { _id, _v, ...rest } = doc as unknown as Record<string, unknown> & { id: string; tenantId: string };
      versions.set(versionKey(name, rest as { id: string; tenantId: string }), typeof _v === "number" ? _v : undefined);
      return rest;
    }));
  }));
  const state = {
    users: byCollection.get("users"), menu: byCollection.get("menuItems"),
    ingredients: byCollection.get("ingredients"), recipes: byCollection.get("recipes"),
    orders: byCollection.get("orders"), shifts: byCollection.get("shifts"),
    clocks: byCollection.get("clocks"), cash: byCollection.get("cash"), audits: byCollection.get("audits"), proposals: byCollection.get("proposals") ?? [],
    planSettings: byCollection.get("planSettings") ?? [], planTasks: byCollection.get("planTasks") ?? [], incidents: byCollection.get("incidents") ?? [],
  } as State;
  return { state, versions };
}

const isDuplicateKey = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: number }).code === 11000;

export class MongoStore implements Store {
  /**
   * Sin transacciones multi-documento: Atlas M0 gratuito no las soporta
   * («Only servers in a sharded cluster can start a new transaction...»).
   * Escrituras secuenciales idempotentes con CAS por versión, compensación
   * si algo falla a mitad y reintento con estado fresco ante conflicto.
   * Producción con dinero real: replica set con transacciones.
   */
  private async run<T>(fn: (state: State) => T, duplicateOrder?: { tenantId: string; clientOrderId: string }): Promise<T> {
    const { database } = await connect();
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { state, versions } = await loadState(database);
      const before = structuredClone(state);
      const result = fn(state);
      const plan = planStateSave(before, state);
      if (!plan.length) return result;
      try {
        await applyStatePlan(database as never, plan, versions);
        return result;
      } catch (error) {
        lastError = error;
        if (duplicateOrder && isDuplicateKey(error)) {
          // Otro puesto ganó la carrera con el mismo clientOrderId (o ticket):
          // si el pedido ya existe, devolverlo sin descontar stock otra vez.
          const existing = await database.collection("orders").findOne({
            tenantId: duplicateOrder.tenantId, clientOrderId: duplicateOrder.clientOrderId,
          });
          if (existing) {
            const { _id, _v, ...order } = existing as unknown as Record<string, unknown>;
            return order as T;
          }
        }
        if (error instanceof StateConflictError || isDuplicateKey(error)) continue;
        throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("No se pudo guardar: conflicto repetido, inténtalo otra vez");
  }
  private async read<T>(fn: (state: State) => T): Promise<T> {
    const { database } = await connect();
    return fn((await loadState(database)).state);
  }
  async userById(id: string) { return this.read((s) => s.users.find((u) => u.id === id) ?? null); }
  async userByEmail(email: string) { return this.read((s) => s.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null); }
  async menu(user: User) { return this.read((s) => menuWithStock(s, user)); }
  async createOrder(user: User, input: CreateOrderInput): Promise<Order> {
    return this.run((s) => createOrderInState(s, user, input), { tenantId: user.tenantId, clientOrderId: input.clientOrderId });
  }
  async orders(user: User) { return this.read((s) => { requireCan(user, "order:read"); return s.orders.filter((o) => o.tenantId === user.tenantId && o.localId === user.localId).slice().reverse(); }); }
  async advance(user: User, orderId: string, station?: string) { return this.run((s) => advanceOrderInState(s, user, orderId, station)); }
  async inventory(user: User) { return this.read((s) => { requireCan(user, "stock:read"); return { ingredients: s.ingredients.filter((i) => i.tenantId === user.tenantId && i.localId === user.localId), recipes: s.recipes.filter((r) => r.tenantId === user.tenantId && r.localId === user.localId), menu: menuWithStock(s, user) }; }); }
  async adjustStock(user: User, input: Parameters<typeof adjustStockInState>[2]) { return this.run((s) => adjustStockInState(s, user, input)); }
  async staff(user: User) { return this.read((s) => staffView(s, user)); }
  async clock(user: User, input: Parameters<typeof clockInState>[2]) { return this.run((s) => clockInState(s, user, input)); }
  async cash(user: User) { return this.read((s) => cashView(s, user)); }
  async openCash(user: User, floatCents: number) { return this.run((s) => openCashInState(s, user, floatCents)); }
  async closeCash(user: User, countedCents: number) { return this.run((s) => closeCashInState(s, user, countedCents)); }
  async audits(user: User) { return this.read((s) => { requireCan(user, "audit:read"); return s.audits.filter((a) => a.tenantId === user.tenantId && a.localId === user.localId).slice().reverse(); }); }
  async salesSummary(user: User, date?: string) { return this.read((s) => salesSummaryInState(s, user, date)); }
  async proposeMenuChange(user: User, input: Parameters<typeof proposeMenuChangeInState>[2]): Promise<MenuChangeProposal> { return this.run((s) => proposeMenuChangeInState(s, user, input)); }
  async confirmMenuChange(user: User, proposalId: string, confirmation: string): Promise<MenuChangeProposal> { return this.run((s) => confirmMenuChangeInState(s, user, proposalId, confirmation)); }
  async rejectMenuChange(user: User, proposalId: string): Promise<MenuChangeProposal> { return this.run((s) => rejectMenuChangeInState(s, user, proposalId)); }
  async recordAudit(user: User, type: string, detail: string) { await this.run((s) => recordAuditInState(s, user, type, detail)); }
  async planning(user: User, date?: string) { return this.run((s) => planningViewInState(s, user, date)); }
  async savePlanSettings(user: User, input: Partial<PlanSettings>) { return this.run((s) => savePlanSettingsInState(s, user, input)); }
  async upsertPlanTask(user: User, input: Parameters<typeof upsertPlanTaskInState>[2]) { return this.run((s) => upsertPlanTaskInState(s, user, input)); }
  async confirmPlanTask(user: User, taskId: string, status: PlanTaskStatus, note?: string) { return this.run((s) => confirmPlanTaskInState(s, user, taskId, status, note)); }
  async createIncident(user: User, input: Parameters<typeof createIncidentInState>[2]) { return this.run((s) => createIncidentInState(s, user, input)); }
  async resolveIncident(user: User, incidentId: string, note?: string) { return this.run((s) => resolveIncidentInState(s, user, incidentId, note)); }
  async operations(user: User) { return this.run((s) => operationsViewInState(s, user)); }
  async createSupplierTask(user: User) { return this.run((s) => createSupplierTaskInState(s, user)); }
  async simulation() { return this.run((s) => simulationViewInState(s)); }
  async resetSimulation(actor: User) { return this.run((s) => resetSimulationInState(s, actor)); }
}
