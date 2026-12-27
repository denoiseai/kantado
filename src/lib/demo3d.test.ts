import { describe, expect, it } from "vitest";
import { createRandomOrder, formatClock, formatEuro, orderStatusLabel } from "./demo3d";

describe("demo 3D", () => {
  it("crea pedidos con tareas por estación y tiempos reales", () => {
    const values = [0, 0.1, 0.1, 0.1];
    const order = createRandomOrder(7, () => values.shift() ?? 0);
    expect(order.code).toBe("K-1959");
    expect(order.items.map((item) => item.name)).toEqual(["Menú hamburguesa", "Patatas"]);
    expect(order.totalCents).toBe(1590);
    expect(order.includesDrink).toBe(true);
    // Parrilla 210 + montaje 60 en serie; fritos 180+180 en paralelo; más 35 s de bandeja.
    expect(order.tasks).toEqual([
      { station: "parrilla", label: "Carne a la parrilla", seconds: 210 },
      { station: "montaje", label: "Montar hamburguesa", seconds: 60 },
      { station: "fritos", label: "Patatas del menú + Patatas", seconds: 360 },
    ]);
    expect(order.cookSeconds).toBe(395);
  });

  it("la bebida es autoservicio y no entra en cocina", () => {
    const values = [0.4, 0.9, 0.1];
    const order = createRandomOrder(3, () => values.shift() ?? 0);
    expect(order.items.map((item) => item.name)).toEqual(["Hamburguesa", "Bebida autoservicio"]);
    expect(order.tasks.map((task) => task.station)).toEqual(["parrilla", "montaje"]);
    expect(order.includesDrink).toBe(true);
  });

  it("formatea dinero, reloj y estados en español", () => {
    expect(formatEuro(1195)).toBe("11,95 €");
    expect(formatClock(245)).toBe("4:05");
    expect(orderStatusLabel("montando")).toBe("Montando bandeja");
  });
});
