import { describe, expect, it } from "vitest";
import { calculateProfitability, createGroupOrder, createRandomOrder, DEFAULT_PROFIT_ASSUMPTIONS, formatClock, formatEuro, orderStatusLabel } from "./demo3d";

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

import {
  addKitchenWaste, addTrayWaste, consumeSupplies, createDemoBins, createDemoSupplies,
  emptyBin, fullestBin, lowSupplies, missingSupplies, receiveSupplierDelivery,
  restockSupply, supplyById, taskConsumption,
} from "./demo3d";

describe("demo 3D suministros y basura", () => {
  it("cada tarea descuenta sus ingredientes al empezar", () => {
    expect(taskConsumption({ station: "parrilla", label: "Carne a la parrilla", seconds: 210 })).toEqual({ carne: 1 });
    expect(taskConsumption({ station: "montaje", label: "Montar hamburguesa", seconds: 60 }))
      .toEqual({ pan: 1, queso: 1, verdura: 1 });
    expect(taskConsumption({ station: "fritos", label: "Patatas del menú + Patatas", seconds: 360 }))
      .toEqual({ patatas: 2, aceite: 1 });
    expect(taskConsumption({ station: "fritos", label: "Croquetas", seconds: 240 }))
      .toEqual({ croquetas: 1, aceite: 1 });
    expect(taskConsumption({ station: "montaje", label: "Ensalada", seconds: 105 })).toEqual({ verdura: 1 });
    expect(taskConsumption({ station: "montaje", label: "Montar hamburguesa · ALERGIA sin queso", seconds: 105 }))
      .toEqual({ pan: 1, verdura: 1 });
  });

  it("si falta ingrediente no descuenta nada y avisa cuál falta", () => {
    const supplies = createDemoSupplies();
    supplyById(supplies, "carne").station = 0;
    expect(missingSupplies(supplies, { carne: 1 }).map((s) => s.id)).toEqual(["carne"]);
    expect(consumeSupplies(supplies, { carne: 1 })).toBe(false);
    expect(supplyById(supplies, "carne").station).toBe(0);
    expect(consumeSupplies(supplies, { pan: 2 })).toBe(true);
    expect(supplyById(supplies, "pan").station).toBe(12);
  });

  it("reponer mueve una caja del almacén al puesto y el proveedor repone almacén", () => {
    const supplies = createDemoSupplies();
    const carne = supplyById(supplies, "carne");
    carne.station = 4;
    expect(lowSupplies(supplies).map((s) => s.id)).toContain("carne");
    expect(restockSupply(carne)).toBe(12);
    expect(carne.station).toBe(16);
    expect(carne.warehouse).toBe(24);
    carne.warehouse = 3;
    const boxes = receiveSupplierDelivery(supplies);
    expect(boxes).toBeGreaterThan(0);
    expect(carne.warehouse).toBe(39);
    expect(carne.station).toBe(16);
  });

  it("la basura sube con bandejas y mermas, y se vacía por cubo", () => {
    const bins = createDemoBins();
    addTrayWaste(bins, true);
    addKitchenWaste(bins);
    expect(bins).toEqual({ organico: 27, envases: 17, papel: 14 });
    expect(fullestBin(bins)).toEqual({ id: "organico", level: 27 });
    emptyBin(bins, "organico");
    expect(bins.organico).toBe(0);
    for (let i = 0; i < 30; i++) addTrayWaste(bins, true);
    expect(Math.max(bins.organico, bins.envases, bins.papel)).toBe(100);
  });
});

describe("demo 3D grupos", () => {
  it("un pedido de grupo lleva un principal por persona y consume por persona", () => {
    const order = createGroupOrder(11, 4, () => 0.1);
    expect(order.items.filter((item) => item.id.startsWith("menu-"))).toHaveLength(4);
    expect(order.includesDrink).toBe(true);
    expect(taskConsumption(order.tasks.find((task) => task.station === "parrilla")!)).toEqual({ carne: 4 });
    expect(taskConsumption(order.tasks.find((task) => task.station === "montaje")!))
      .toEqual({ pan: 4, queso: 4, verdura: 4 });
  });
});

import { boxLabelText, createOrderBoxes } from "./demo3d";

describe("demo 3D dispensador y etiquetas", () => {
  it("dos menús llevan cajas etiquetadas Menú 1/2 y 2/2 con posición", () => {
    const values = [0, 0.9, 0.9, 0];
    const order = createGroupOrder(5, 2, () => values.shift() ?? 0);
    const boxes = createOrderBoxes(order);
    expect(boxes).toHaveLength(4);
    expect(boxes.map((box) => box.lane)).toEqual(["hamburguesas", "patatas", "hamburguesas", "patatas"]);
    expect(boxLabelText(order.code, boxes[0])).toContain("Menú 1/2 · 1/4");
    expect(boxLabelText(order.code, boxes[2])).toContain("Menú 2/2 · 3/4");
    expect(boxes.every((box) => box.station === "montaje" || box.station === "fritos")).toBe(true);
  });

  it("la alergia va en la etiqueta de la hamburguesa y la bebida no lleva caja", () => {
    const values = [0.4, 0.9, 0.1];
    const order = createGroupOrder(3, 1, () => values.shift() ?? 0);
    const boxes = createOrderBoxes(order, true);
    expect(boxes).toHaveLength(1);
    expect(boxLabelText(order.code, boxes[0])).toContain("ALERGIA · sin queso");
  });
});

import {
  bottleneckRecommendations, classifyLogEvent, formatSimClock, logToCsv, logToJson, logToMarkdown,
} from "./demo3d";

describe("demo 3D registro", () => {
  it("clasifica eventos y exporta MD, CSV y JSON con resumen", () => {
    const events = [
      { t: 65, type: classifyLogEvent("Cuello de botella: carril de patatas lleno"), detail: "Cuello de botella: carril de patatas lleno" },
      { t: 130, type: classifyLogEvent("Proveedor deja 4 cajas en almacén"), detail: "Proveedor deja 4 cajas en almacén" },
    ];
    const summary = {
      salesCents: 27435, served: 3, active: 8, averageWaitSeconds: 1013,
      stationQueues: {
        parrilla: { max: 6, average: 3.2 },
        montaje: { max: 7, average: 3.8 },
        fritos: { max: 6, average: 3.1 },
      },
      laneFull: 2, missingSupply: 1, dirtyTables: 2,
      bins: { organico: 80, envases: 40, papel: 30 }, wasteKg: 1.25,
    };
    expect(formatSimClock(3725)).toBe("01:02:05");
    expect(events.map((event) => event.type)).toEqual(["cuello-botella", "stock"]);
    expect(bottleneckRecommendations(summary).join(" ")).toContain("parrilla");
    expect(logToMarkdown(events, summary)).toContain("274,35 €");
    expect(logToMarkdown(events, summary)).toContain("Recomendaciones de personal");
    expect(logToCsv(events)).toContain("12:01:05,65");
    expect(JSON.parse(logToJson(events, summary)).eventos).toHaveLength(2);
  });
});

describe("rentabilidad simulación", () => {
  it("descuenta IVA, receta, personal, fijos, mermas y comisiones", () => {
    const p = calculateProfitability({
      salesGrossCents: 11000, cashCents: 5500, cardCents: 5500, onlineCents: 0,
      orders: 10, delivered: 9, elapsedSeconds: 3600, wasteKg: 1,
      itemCounts: { "menu-hamburguesa": 10 },
    }, DEFAULT_PROFIT_ASSUMPTIONS);
    expect(p.netSalesCents).toBe(10000);
    expect(p.ingredientCents).toBe(3900);
    expect(p.staffHours).toBe(5);
    expect(p.laborCents).toBe(8000);
    expect(p.fixedCents).toBe(1900);
    expect(p.resultCents).toBeLessThan(0);
    expect(p.breakEvenOrdersPerHour).toBeGreaterThan(10);
  });
});

import { DAY_DURATION_SECONDS, DAY_TASKS, demandFactor, formatDayClock, staffHoursUntil, staffScheduled } from "./demo3d";
describe("jornada 12:00-23:30", () => {
  it("reloj, picos, turnos y tareas hasta limpieza/cierre", () => {
    expect(DAY_DURATION_SECONDS).toBe(41400);
    expect(formatDayClock(0)).toBe("12:00:00");
    expect(formatDayClock(DAY_DURATION_SECONDS)).toBe("23:30:00");
    expect(demandFactor(3600)).toBeGreaterThan(demandFactor(5 * 3600));
    expect(demandFactor(9 * 3600)).toBeGreaterThan(demandFactor(6 * 3600));
    expect(staffScheduled(2 * 3600).people).toBe(7);
    expect(staffHoursUntil(DAY_DURATION_SECONDS)).toBeCloseTo(65.5);
    expect(DAY_TASKS.map((t) => t.category)).toEqual(expect.arrayContaining(["apertura", "mise en place", "APPCC", "limpieza", "basura", "caja", "stock"]));
    expect(DAY_TASKS.at(-1)?.title).toContain("APPCC cierre");
  });
});
