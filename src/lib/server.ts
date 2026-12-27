import { cookieFrom, hashSecret, readSession } from "./auth";
import { MemoryStore, publicUser, type Store } from "./domain";
import { MongoStore } from "./mongo";
const globalStore = globalThis as typeof globalThis & { kantadoStore?: Store };
export function store(): Store {
  globalStore.kantadoStore ??= process.env.MONGODB_URI ? new MongoStore() : new MemoryStore();
  return globalStore.kantadoStore;
}
export async function currentUser(req: Request) {
  const userId = readSession(cookieFrom(req));
  const user = userId ? await store().userById(userId) : null;
  if (!user) throw new Error("Entra primero");
  return user;
}
export { publicUser, hashSecret };
export function jsonError(e: unknown) {
  const message = e instanceof Error ? e.message : "Error";
  const status = message === "Entra primero" ? 401 : message.startsWith("Sin permiso") ? 403 : 400;
  return Response.json({ error: message, ...(status === 403 ? { code: "sin_permiso" } : {}) }, { status });
}
