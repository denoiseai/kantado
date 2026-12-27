import { MongoClient } from "mongodb";
import { buildOrder, nextStatus, requireCan, seedMenu, seedUsers, type CreateOrderInput, type MenuItem, type Order, type Store, type User } from "./domain";

let clientPromise: Promise<MongoClient> | undefined;
async function db() {
  const uri = process.env.MONGODB_URI!;
  clientPromise ??= new MongoClient(uri).connect();
  const database = (await clientPromise).db(process.env.MONGODB_DB || "kantado");
  await database.collection("orders").createIndex({ tenantId: 1, clientOrderId: 1 }, { unique: true });
  await database.collection("orders").createIndex({ tenantId: 1, localId: 1, createdAt: -1 });
  await database.collection("menuItems").createIndex({ tenantId: 1, localId: 1, id: 1 }, { unique: true });
  if ((await database.collection("users").countDocuments()) === 0) {
    await database.collection("users").insertMany(seedUsers);
    await database.collection("menuItems").insertMany(seedMenu);
  }
  return database;
}
const clean = <T extends object>(doc: T) => { const { _id, ...rest } = doc as T & { _id?: unknown }; return rest as T; };

export class MongoStore implements Store {
  async user(id: string) { const u = await (await db()).collection<User>("users").findOne({ id }); if (!u) throw new Error("Usuario demo no válido"); return clean(u); }
  async menu(user: User) { requireCan(user, "menu:read"); return (await (await db()).collection<MenuItem>("menuItems").find({ tenantId: user.tenantId, localId: user.localId, available: true }).toArray()).map(clean); }
  async createOrder(user: User, input: CreateOrderInput) {
    const database = await db();
    const existing = await database.collection<Order>("orders").findOne({ tenantId: user.tenantId, clientOrderId: input.clientOrderId });
    if (existing) return clean(existing);
    const menu = await this.menu(user);
    const order = buildOrder(user, menu, input);
    try { await database.collection<Order>("orders").insertOne(order); }
    catch (e: unknown) {
      const again = await database.collection<Order>("orders").findOne({ tenantId: user.tenantId, clientOrderId: input.clientOrderId });
      if (again) return clean(again); throw e;
    }
    return order;
  }
  async orders(user: User) { requireCan(user, "order:read"); return (await (await db()).collection<Order>("orders").find({ tenantId: user.tenantId, localId: user.localId }).sort({ createdAt: -1 }).limit(100).toArray()).map(clean); }
  async advance(user: User, orderId: string) {
    requireCan(user, "order:advance");
    const database = await db();
    const order = await database.collection<Order>("orders").findOne({ id: orderId, tenantId: user.tenantId, localId: user.localId });
    if (!order) throw new Error("Pedido no encontrado en este local");
    const status = nextStatus(order.status);
    await database.collection<Order>("orders").updateOne({ id: orderId, tenantId: user.tenantId }, { $set: { status } });
    return { ...clean(order), status };
  }
}
