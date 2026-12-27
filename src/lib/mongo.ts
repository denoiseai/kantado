import { MongoClient, type ClientSession, type Db } from "mongodb";
import { adjustStockInState, cashView, clockInState, closeCashInState, createOrderInState, menuWithStock, nextStatus, openCashInState, requireCan, seedIngredients, seedMenu, seedRecipes, seedShifts, seedUsers, staffView, type CreateOrderInput, type State, type Store, type User } from "./domain";

let clientPromise: Promise<MongoClient> | undefined;
const COLLECTIONS = ["users", "menuItems", "ingredients", "recipes", "orders", "shifts", "clocks", "cash", "audits"] as const;
async function connect() {
  clientPromise ??= new MongoClient(process.env.MONGODB_URI!).connect();
  const client = await clientPromise;
  const database = client.db(process.env.MONGODB_DB || "kantado");
  for (const name of COLLECTIONS) {
    await database.collection(name).createIndex({ tenantId: 1, localId: 1, id: 1 }, { unique: true });
  }
  await database.collection("orders").createIndex({ tenantId: 1, clientOrderId: 1 }, { unique: true });
  await database.collection("users").createIndex({ email: 1 }, { sparse: true });
  // Semilla idempotente: crea lo que falte sin pisar stock ni pedidos existentes.
  const seed: Record<string, { id: string; tenantId: string }[]> = { users: seedUsers, menuItems: seedMenu, ingredients: seedIngredients, recipes: seedRecipes, shifts: seedShifts() };
  for (const [name, docs] of Object.entries(seed)) for (const doc of docs)
    await database.collection(name).updateOne({ tenantId: doc.tenantId, id: doc.id }, { $setOnInsert: doc }, { upsert: true });
  return { client, database };
}
const clean = <T extends object>(doc: T) => { const { _id, ...rest } = doc as T & { _id?: unknown }; return rest as T; };
async function loadState(database: Db, session?: ClientSession): Promise<State> {
  const get = async (name: string) => (await database.collection(name).find({}, { session }).toArray()).map(clean) as never[];
  const [users, menu, ingredients, recipes, orders, shifts, clocks, cash, audits] = await Promise.all(COLLECTIONS.map(get));
  return { users, menu, ingredients, recipes, orders, shifts, clocks, cash, audits } as State;
}
async function saveState(database: Db, state: State, session?: ClientSession) {
  const byCollection: Record<string, { id: string; tenantId: string }[]> = { users: state.users, menuItems: state.menu, ingredients: state.ingredients, recipes: state.recipes, orders: state.orders, shifts: state.shifts, clocks: state.clocks, cash: state.cash, audits: state.audits };
  for (const [name, docs] of Object.entries(byCollection)) for (const doc of docs)
    await database.collection(name).replaceOne({ tenantId: doc.tenantId, id: doc.id }, doc, { upsert: true, session });
}
export class MongoStore implements Store {
  private async run<T>(fn: (state: State) => T): Promise<T> {
    const { client, database } = await connect();
    const session = client.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        const state = await loadState(database, session);
        result = fn(state);
        await saveState(database, state, session);
      });
      return result;
    } finally { await session.endSession(); }
  }
  private async read<T>(fn: (state: State) => T): Promise<T> {
    const { database } = await connect();
    return fn(await loadState(database));
  }
  async userById(id: string) { return this.read((s) => s.users.find((u) => u.id === id) ?? null); }
  async userByEmail(email: string) { return this.read((s) => s.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null); }
  async menu(user: User) { return this.read((s) => menuWithStock(s, user).filter((m) => m.available)); }
  async createOrder(user: User, input: CreateOrderInput) { return this.run((s) => createOrderInState(s, user, input)); }
  async orders(user: User) { return this.read((s) => { requireCan(user, "order:read"); return s.orders.filter((o) => o.tenantId === user.tenantId && o.localId === user.localId).slice().reverse(); }); }
  async advance(user: User, orderId: string) { return this.run((s) => { requireCan(user, "order:advance"); const o = s.orders.find((x) => x.id === orderId && x.tenantId === user.tenantId && x.localId === user.localId); if (!o) throw new Error("Pedido no encontrado en este local"); o.status = nextStatus(o.status); return o; }); }
  async inventory(user: User) { return this.read((s) => { requireCan(user, "stock:read"); return { ingredients: s.ingredients.filter((i) => i.tenantId === user.tenantId && i.localId === user.localId), recipes: s.recipes.filter((r) => r.tenantId === user.tenantId && r.localId === user.localId), menu: menuWithStock(s, user) }; }); }
  async adjustStock(user: User, input: Parameters<typeof adjustStockInState>[2]) { return this.run((s) => adjustStockInState(s, user, input)); }
  async staff(user: User) { return this.read((s) => staffView(s, user)); }
  async clock(user: User, input: Parameters<typeof clockInState>[2]) { return this.run((s) => clockInState(s, user, input)); }
  async cash(user: User) { return this.read((s) => cashView(s, user)); }
  async openCash(user: User, floatCents: number) { return this.run((s) => openCashInState(s, user, floatCents)); }
  async closeCash(user: User, countedCents: number) { return this.run((s) => closeCashInState(s, user, countedCents)); }
  async audits(user: User) { return this.read((s) => { requireCan(user, "audit:read"); return s.audits.filter((a) => a.tenantId === user.tenantId && a.localId === user.localId).slice().reverse(); }); }
}
