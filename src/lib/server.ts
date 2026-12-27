import { MemoryStore, type Store } from "./domain";
import { MongoStore } from "./mongo";
const globalStore = globalThis as typeof globalThis & { kantadoStore?: Store };
export function store(): Store {
  globalStore.kantadoStore ??= process.env.MONGODB_URI ? new MongoStore() : new MemoryStore();
  return globalStore.kantadoStore;
}
export async function currentUser(req: Request) {
  return store().user(req.headers.get("x-kantado-user") || "gerente-demo");
}
export function jsonError(e: unknown) {
  return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
}
