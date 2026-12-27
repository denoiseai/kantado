import type { State } from "./domain";

export type StateDoc = { id: string; tenantId: string; localId?: string } & Record<string, unknown>;
export type CollectionName = "ingredients" | "orders" | "cash" | "clocks" | "audits" | "users" | "menuItems" | "recipes" | "shifts" | "proposals" | "planSettings" | "planTasks" | "incidents";
export const STATE_COLLECTIONS: { name: CollectionName; docs: (state: State) => StateDoc[] }[] = [
  { name: "ingredients", docs: (s) => s.ingredients as unknown as StateDoc[] },
  { name: "orders", docs: (s) => s.orders as unknown as StateDoc[] },
  { name: "cash", docs: (s) => s.cash as unknown as StateDoc[] },
  { name: "clocks", docs: (s) => s.clocks as unknown as StateDoc[] },
  { name: "audits", docs: (s) => s.audits as unknown as StateDoc[] },
  { name: "users", docs: (s) => s.users as unknown as StateDoc[] },
  { name: "menuItems", docs: (s) => s.menu as unknown as StateDoc[] },
  { name: "recipes", docs: (s) => s.recipes as unknown as StateDoc[] },
  { name: "shifts", docs: (s) => s.shifts as unknown as StateDoc[] },
  { name: "proposals", docs: (s) => (s.proposals ?? []) as unknown as StateDoc[] },
  { name: "planSettings", docs: (s) => (s.planSettings ?? []) as unknown as StateDoc[] },
  { name: "planTasks", docs: (s) => (s.planTasks ?? []) as unknown as StateDoc[] },
  { name: "incidents", docs: (s) => (s.incidents ?? []) as unknown as StateDoc[] },
];

export interface StateOp {
  kind: "insert" | "update" | "delete";
  collection: CollectionName;
  before?: StateDoc;
  after: StateDoc;
}

export class StateConflictError extends Error {
  constructor(message = "Conflicto de concurrencia: reintentar con estado fresco") {
    super(message);
    this.name = "StateConflictError";
  }
}

const keyOf = (collection: string, doc: StateDoc) => `${collection}:${doc.tenantId}:${doc.id}`;
export const versionKey = keyOf;

function stable(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "undefined";
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUndefined) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, stripUndefined(v)]),
    ) as T;
  }
  return value;
}

/**
 * Plan mínimo: solo documentos nuevos o cambiados. Nada de reescribir todo el
 * estado (eso pisaba escrituras concurrentes de otros puestos).
 * Orden: primero actualizaciones (p. ej. descontar stock), después altas
 * (pedido, auditoría). Si un alta falla, se compensa lo ya escrito.
 */
export function planStateSave(before: State, after: State): StateOp[] {
  const updates: StateOp[] = [];
  const inserts: StateOp[] = [];
  const deletes: StateOp[] = [];
  for (const { name, docs } of STATE_COLLECTIONS) {
    const beforeByKey = new Map(docs(before).map((d) => [keyOf(name, d), d]));
    const afterKeys = new Set(docs(after).map((d) => keyOf(name, d)));
    for (const doc of docs(after)) {
      const old = beforeByKey.get(keyOf(name, doc));
      if (!old) inserts.push({ kind: "insert", collection: name, after: stripUndefined(doc) });
      else if (stable(old) !== stable(doc)) updates.push({ kind: "update", collection: name, before: stripUndefined(old), after: stripUndefined(doc) });
    }
    for (const old of docs(before)) {
      if (!afterKeys.has(keyOf(name, old))) deletes.push({ kind: "delete", collection: name, before: stripUndefined(old), after: stripUndefined(old) });
    }
  }
  return [...updates, ...inserts, ...deletes];
}

export interface CollectionLike {
  replaceOne(filter: Record<string, unknown>, replacement: Record<string, unknown>): Promise<{ matchedCount: number }>;
  insertOne(doc: Record<string, unknown>): Promise<unknown>;
  deleteOne(filter: Record<string, unknown>): Promise<{ deletedCount: number }>;
}
export interface DbLike {
  collection(name: string): CollectionLike;
}

const versionFilter = (version: number | undefined) =>
  version === undefined ? { _v: { $exists: false } } : { _v: version };

/**
 * Aplica el plan sin transacción multi-documento (Atlas M0 no las soporta):
 * - CAS por `_v`: si otro puesto tocó el mismo documento, no se pisa; se
 *   compensa lo aplicado y se lanza StateConflictError para reintentar fresco.
 * - Altas con índices únicos (clientOrderId, ticket): duplicado = compensar.
 * - Si algo falla a mitad, compensación en orden inverso, también con CAS,
 *   para no deshacer trabajo ajeno posterior.
 * Límite honesto: si el proceso muere justo entre dos escrituras, puede quedar
 * una escritura sin compensar. Producción con dinero real debe usar replica
 * set con transacciones (Atlas de pago o Mongo propio).
 */
export async function applyStatePlan(
  database: DbLike,
  plan: StateOp[],
  versions: Map<string, number | undefined>,
): Promise<void> {
  const applied: { op: StateOp; writtenVersion: number }[] = [];
  try {
    for (const op of plan) {
      const collection = database.collection(op.collection);
      if (op.kind === "insert") {
        await collection.insertOne({ ...op.after, _v: 0 });
        applied.push({ op, writtenVersion: 0 });
      } else {
        const version = versions.get(keyOf(op.collection, op.after));
        const next = (version ?? 0) + 1;
        const result = await collection.replaceOne(
          { tenantId: op.after.tenantId, id: op.after.id, ...versionFilter(version) },
          { ...op.after, _v: next },
        );
        if (result.matchedCount === 0) throw new StateConflictError();
        applied.push({ op, writtenVersion: next });
      }
    }
  } catch (error) {
    const compensationFailures: string[] = [];
    for (const { op, writtenVersion } of [...applied].reverse()) {
      try {
        const collection = database.collection(op.collection);
        if (op.kind === "insert") {
          const result = await collection.deleteOne({ tenantId: op.after.tenantId, id: op.after.id, _v: writtenVersion });
          if (result.deletedCount === 0) compensationFailures.push(`${op.collection}/${op.after.id}`);
        } else if (op.kind === "delete") {
          await collection.insertOne({ ...op.before, _v: writtenVersion + 1 });
        } else {
          const result = await collection.replaceOne(
            { tenantId: op.after.tenantId, id: op.after.id, _v: writtenVersion },
            { ...op.before, _v: writtenVersion + 1 },
          );
          if (result.matchedCount === 0) compensationFailures.push(`${op.collection}/${op.after.id}`);
        }
      } catch {
        compensationFailures.push(`${op.collection}/${op.after.id}`);
      }
    }
    if (compensationFailures.length && error instanceof Error) {
      error.message += ` (compensación incompleta en: ${compensationFailures.join(", ")})`;
    }
    throw error;
  }
}
