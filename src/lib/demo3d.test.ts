import { describe, expect, it } from "vitest";
import { createRandomOrder, formatEuro, orderStatusLabel } from "./demo3d";

describe("demo 3D", () => {
  it("crea pedidos aleatorios con precio exacto en céntimos", () => {
    const values = [0, 0.1, 0.1, 0.1];
    const order = createRandomOrder(7, () => values.shift() ?? 0);
    expect(order.code).toBe("K-1959");
    expect(order.items.map((item) => item.name)).toEqual(["Menú hamburguesa", "Patatas"]);
    expect(order.totalCents).toBe(1590);
    expect(order.cookSeconds).toBeGreaterThan(0);
  });

  it("formatea dinero y estados en español", () => {
    expect(formatEuro(1195)).toBe("11,95 €");
    expect(orderStatusLabel("cocinando")).toBe("Cocinando");
  });
});
