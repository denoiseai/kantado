import { describe, expect, it } from "vitest";
import { LANE_X, LAYOUT, STATION_X, TABLES_XZ, WAIT_SPOTS_XZ } from "./demo3d-layout";

describe("plano restaurante 3D", () => {
  it("separa pedido al oeste y recogida/online al este", () => {
    expect(LAYOUT.entrance.x).toBeLessThan(LAYOUT.kioskX[0]);
    expect(LAYOUT.orderCounterX).toBeLessThan(LAYOUT.pickupX);
    expect(LAYOUT.pickupX).toBeLessThan(LAYOUT.onlineX);
    expect(LAYOUT.drinks.x).toBeGreaterThan(LAYOUT.onlineX);
  });

  it("pone recepción/almacén al fondo y producción en línea hacia carriles", () => {
    expect(LAYOUT.supplierDoor.z).toBeLessThan(LAYOUT.storage.z);
    expect(LAYOUT.storage.x).toBeLessThan(STATION_X.parrilla);
    expect(STATION_X.parrilla).toBeLessThan(STATION_X.fritos);
    expect(STATION_X.fritos).toBeLessThan(STATION_X.montaje);
    expect(STATION_X.montaje).toBeLessThan(LANE_X.hamburguesas);
    expect(LANE_X.croquetas).toBeLessThan(LAYOUT.pickupX);
  });

  it("deja sala delante, espera junto al mostrador y basura cerca de salida", () => {
    expect(Math.min(...TABLES_XZ.map(([, z]) => z))).toBeGreaterThan(LAYOUT.counterCustomerZ);
    expect(Math.max(...WAIT_SPOTS_XZ.map(([, z]) => z))).toBeLessThan(0);
    expect(LAYOUT.binZ).toBeGreaterThan(7);
    expect(LAYOUT.wc.x).toBeGreaterThan(9);
  });

  it("mantiene pasillos entre mesas", () => {
    const xs = [...new Set(TABLES_XZ.map(([x]) => x))].sort((a, b) => a - b);
    const zs = [...new Set(TABLES_XZ.map(([, z]) => z))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < zs.length; i++) expect(zs[i] - zs[i - 1]).toBeGreaterThanOrEqual(2.69);
    expect(TABLES_XZ).toHaveLength(11);
  });
});
