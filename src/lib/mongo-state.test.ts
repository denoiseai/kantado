import { describe, expect, it } from "vitest";
import { createOrderInState, seedState, type State } from "./domain";
import { applyStatePlan, planStateSave, StateConflictError, versionKey, type DbLike, type StateDoc } from "./mongo-state";

type Stored = StateDoc & { _v?: number };

function fakeDb(seed: Record<string, Stored[]> = {}, failOn?: (collection: string, op: string) => boolean) {
  const data = new Map<string, Stored[]>(Object.entries(seed).map(([k, v]) => [k, structuredClone(v)]));
  const matches = (doc: Stored, filter: Record<string, unknown>) =>
    Object.entries(filter).every(([k, v]) => {
      if (k === "_v" && v && typeof v === "object") return (v as { $exists: boolean }).$exists ? "_v" in doc : !("_v" in doc);
      return doc[k] === v;
    });
  const db: DbLike = {
    collection(name) {
      if (!data.has(name)) data.set(name, []);
      const docs = data.get(name)!;
      return {
        async replaceOne(filter, replacement) {
          if (failOn?.(name, "replaceOne")) throw new Error("fallo simulado replaceOne");
          const i = docs.findIndex((d) => matches(d, filter));
          if (i < 0) return { matchedCount: 0 };
          docs[i] = structuredClone(replacement) as Stored;
          return { matchedCount: 1 };
        },
        async insertOne(doc) {
          if (failOn?.(name, "insertOne")) throw new Error("fallo simulado insertOne");
          const stored = doc as Stored;
          if (docs.some((d) => d.tenantId === stored.tenantId && d.id === stored.id)) {
            throw Object.assign(new Error("duplicate"), { code: 11000 });
          }
          if (name === "orders" && docs.some((d) => d.tenantId === stored.tenantId && d.clientOrderId === stored.clientOrderId)) {
            throw Object.assign(new Error("duplicate clientOrderId"), { code: 11000 });
          }
          docs.push(structuredClone(stored));
          return { insertedId: stored.id };
        },
        async deleteOne(filter) {
          const i = docs.findIndex((d) => matches(d, filter));
          if (i < 0) return { deletedCount: 0 };
          docs.splice(i, 1);
          return { deletedCount: 1 };
        },
      };
    },
  };
  return { db, data };
}

function versionsOf(state: State) {
  const versions = new Map<string, number | undefined>();
  for (const ing of state.ingredients) versions.set(versionKey("ingredients", ing as unknown as StateDoc), undefined);
  return versions;
}

function orderPlan() {
  const before = seedState();
  const after = structuredClone(before);
  const quiosco = after.users.find((u) => u.id === "quiosco-demo")!;
  const order = createOrderInState(after, quiosco, {
    clientOrderId: "m0-1", channel: "kiosko", paymentMethod: "tarjeta_simulada",
    lines: [{ itemId: "burger", qty: 1 }],
  });
  return { before, after, order, plan: planStateSave(before, after) };
}

describe("Mongo M0 sin transacciones", () => {
  it("plan mínimo: stock actualizado antes que el alta del pedido, sin reescribir todo", () => {
    const { plan } = orderPlan();
    expect(plan.length).toBeLessThan(10);
    expect(plan[0]).toMatchObject({ kind: "update", collection: "ingredients" });
    expect(plan.some((op) => op.kind === "insert" && op.collection === "orders")).toBe(true);
    expect(plan.every((op) => ["ingredients", "orders", "audits"].includes(op.collection))).toBe(true);
  });

  it("aplica pedido y stock secuencialmente sin transacción", async () => {
    const { before, after, order, plan } = orderPlan();
    const { db, data } = fakeDb({ ingredients: before.ingredients as unknown as Stored[] });
    await applyStatePlan(db, plan, versionsOf(before));
    expect(data.get("orders")).toHaveLength(1);
    expect(data.get("orders")![0].id).toBe(order.id);
    const ternera = data.get("ingredients")!.find((i) => i.id === "ternera" && i.tenantId === "tenant-demo")!;
    expect(ternera.stockMilli).toBe(after.ingredients.find((i) => i.id === "ternera" && i.tenantId === "tenant-demo")!.stockMilli);
    expect(ternera._v).toBe(1);
  });

  it("si el alta del pedido falla, compensa el stock descontado", async () => {
    const { before, plan } = orderPlan();
    const { db, data } = fakeDb(
      { ingredients: before.ingredients as unknown as Stored[] },
      (collection, op) => collection === "orders" && op === "insertOne",
    );
    await expect(applyStatePlan(db, plan, versionsOf(before))).rejects.toThrow("fallo simulado");
    expect(data.get("orders") ?? []).toHaveLength(0);
    for (const ing of before.ingredients) {
      expect(data.get("ingredients")!.find((i) => i.id === ing.id && i.tenantId === ing.tenantId)!.stockMilli).toBe(ing.stockMilli);
    }
  });

  it("duplicado idempotente: compensa y no descuenta dos veces", async () => {
    const { before, order, plan } = orderPlan();
    const { db, data } = fakeDb({
      ingredients: before.ingredients as unknown as Stored[],
      orders: [{ ...(order as unknown as Stored), _v: 0 }],
    });
    await expect(applyStatePlan(db, plan, versionsOf(before))).rejects.toMatchObject({ code: 11000 });
    expect(data.get("orders")).toHaveLength(1);
    expect(data.get("ingredients")!.find((i) => i.id === "ternera" && i.tenantId === "tenant-demo")!.stockMilli)
      .toBe(before.ingredients.find((i) => i.id === "ternera" && i.tenantId === "tenant-demo")!.stockMilli);
  });

  it("CAS: si otro puesto tocó el stock, conflicto sin pisar su escritura", async () => {
    const { before, plan } = orderPlan();
    const ingredients = structuredClone(before.ingredients) as unknown as Stored[];
    // Otro puesto ya escribió ternera (versión 5) después de nuestra lectura.
    const ternera = ingredients.find((i) => i.id === "ternera" && i.tenantId === "tenant-demo")!;
    ternera.stockMilli = 123_000;
    ternera._v = 5;
    const { db, data } = fakeDb({ ingredients });
    await expect(applyStatePlan(db, plan, versionsOf(before))).rejects.toBeInstanceOf(StateConflictError);
    const after = data.get("ingredients")!.find((i) => i.id === "ternera" && i.tenantId === "tenant-demo")!;
    expect(after.stockMilli).toBe(123_000);
    expect(after._v).toBe(5);
    expect(data.get("orders") ?? []).toHaveLength(0);
    // Lo aplicado antes del conflicto quedó compensado.
    for (const ing of before.ingredients.filter((i) => i.id !== "ternera")) {
      expect(data.get("ingredients")!.find((i) => i.id === ing.id && i.tenantId === ing.tenantId)!.stockMilli).toBe(ing.stockMilli);
    }
  });

  it("sin cambios, plan vacío (pedido idempotente ya existente no escribe)", () => {
    const state = seedState();
    expect(planStateSave(state, structuredClone(state))).toEqual([]);
  });
});
