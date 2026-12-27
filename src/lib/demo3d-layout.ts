import type { DemoStation } from "./demo3d";

/**
 * Plano rectangular de hamburguesería rápida, en metros aproximados.
 * Eje X: oeste (-12) a este (+12). Eje Z: fondo/cocina (-8,5) a entrada (+8,5).
 * Cliente: entrada y pedido al oeste, recogida al este, sala delante.
 * Producción: recepción/almacén/cámara al fondo oeste y línea hacia el pase.
 */
export const LAYOUT = {
  floor: { width: 24, depth: 17 },
  entrance: { x: -8.8, z: 8.65 },
  exit: { x: -8.8, z: 8.65 },
  kioskX: [-8.6, -6.7],
  kioskZ: -0.7,
  kioskQueueZ: 0.35,
  orderCounterX: -2.8,
  counterCustomerZ: -2.65,
  counterStaffZ: -4.05,
  staffDoorWestX: -4.9,
  staffDoorEastX: 8.2,
  pickupX: 5.4,
  onlineX: 7.0,
  onlineDoor: { x: 12.45, z: -2.65 },
  assemblerX: 4.7,
  drinks: { x: 9.9, z: -1.2 },
  sauces: { x: 9.9, z: 0.75 },
  binX: { organico: -4.6, envases: -3.7, papel: -2.8 },
  binZ: 7.85,
  trayReturnX: -1.9,
  container: { x: -10.8, z: 7.85 },
  wc: { x: 9.9, z: 6.85 },
  breakRoom: { x: 10.2, z: -6.7 },
  storage: { x: -8.0, z: -5.6 },
  supplierDoor: { x: -9.8, z: -9.25 },
  supplierDrop: { x: -9.8, z: -6.55 },
  kitchenAisleZ: -5.6,
  rearCorridorZ: -7.75,
  waitAisleZ: -1.65,
  frontAisleZ: 8.0,
  diningAislesX: [-2.2, 0.9, 3.9, 6.9, 9.9],
  diningAislesZ: [0.55, 2.85, 5.15, 8.0],
  cleanerHome: { x: -1.6, z: 5.15 },
  spill: { x: 3.9, z: 2.85 },
} as const;

export const WAIT_SPOTS_XZ: [number, number][] = [
  [-0.8, -1.55], [0.6, -1.55], [2.0, -1.55], [3.4, -1.55],
  [-0.8, -0.55], [0.6, -0.55], [2.0, -0.55], [3.4, -0.55],
];

export const TABLES_XZ: [number, number][] = [
  [-0.6, 1.2], [2.4, 1.2], [5.4, 1.2], [8.4, 1.2],
  [-0.6, 3.9], [2.4, 3.9], [5.4, 3.9], [8.4, 3.9],
  [-0.6, 6.6], [2.4, 6.6], [5.4, 6.6],
];
export const TABLE_CAPACITY = [2, 4, 4, 2, 4, 6, 4, 4, 2, 4, 6];

/** Línea de producción de oeste a este: parrilla y fritos bajo campana, montaje frío después. */
export const STATION_X: Record<DemoStation, number> = {
  parrilla: -5.9,
  fritos: -3.7,
  montaje: -1.3,
};
export const LANE_X = {
  hamburguesas: 0.8,
  ensalada: 1.8,
  patatas: 2.8,
  croquetas: 3.8,
} as const;

export function diningAisleForTable(tableX: number): number {
  return LAYOUT.diningAislesX.reduce((best, aisle) =>
    Math.abs(aisle - (tableX + 1.5)) < Math.abs(best - (tableX + 1.5)) ? aisle : best,
  LAYOUT.diningAislesX[0]);
}

export function tableApproachZ(tableZ: number): number {
  return tableZ + 1.35;
}
