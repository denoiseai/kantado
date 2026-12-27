export type DemoStation = "parrilla" | "montaje" | "fritos";

export type DemoMenuItem = {
  id: string;
  name: string;
  priceCents: number;
  station: DemoStation | "bebidas";
  /** Tiempo real de preparación en segundos de restaurante. */
  seconds: number;
  includesDrink?: boolean;
  components?: { station: DemoStation; label: string; seconds: number }[];
};

export const ASSEMBLY_SECONDS = 35;
export const DRINK_FILL_SECONDS = 14;

export const DEMO_MENU: DemoMenuItem[] = [
  {
    id: "menu-hamburguesa", name: "Menú hamburguesa", priceCents: 1195, station: "montaje", seconds: 210, includesDrink: true,
    components: [
      { station: "parrilla", label: "Carne a la parrilla", seconds: 210 },
      { station: "montaje", label: "Montar hamburguesa", seconds: 60 },
      { station: "fritos", label: "Patatas del menú", seconds: 180 },
    ],
  },
  { id: "hamburguesa", name: "Hamburguesa", priceCents: 895, station: "parrilla", seconds: 270,
    components: [
      { station: "parrilla", label: "Carne a la parrilla", seconds: 210 },
      { station: "montaje", label: "Montar hamburguesa", seconds: 60 },
    ] },
  {
    id: "menu-ensalada", name: "Menú ensalada", priceCents: 1095, station: "montaje", seconds: 105, includesDrink: true,
    components: [
      { station: "montaje", label: "Ensalada", seconds: 105 },
      { station: "fritos", label: "Patatas del menú", seconds: 180 },
    ],
  },
  { id: "patatas", name: "Patatas", priceCents: 395, station: "fritos", seconds: 180 },
  { id: "croquetas", name: "Croquetas", priceCents: 650, station: "fritos", seconds: 240 },
  { id: "bebida", name: "Bebida autoservicio", priceCents: 250, station: "bebidas", seconds: DRINK_FILL_SECONDS, includesDrink: true },
];

export type DemoKitchenTask = {
  station: DemoStation;
  label: string;
  seconds: number;
};

export type DemoOrder = {
  id: number;
  code: string;
  items: DemoMenuItem[];
  totalCents: number;
  /** Segundos reales hasta listo si cada estación empieza ya: estaciones en paralelo + montaje. */
  cookSeconds: number;
  tasks: DemoKitchenTask[];
  includesDrink: boolean;
};

export function createRandomOrder(sequence: number, random: () => number = Math.random): DemoOrder {
  const main = DEMO_MENU[Math.floor(random() * 3)];
  const items = [main];
  if (random() < 0.45) items.push(DEMO_MENU[3 + Math.floor(random() * 2)]);
  if (random() < 0.7 && !main.id.startsWith("menu-")) items.push(DEMO_MENU[5]);

  const byStation = new Map<DemoStation, DemoKitchenTask>();
  for (const item of items) {
    const parts = item.components ?? (item.station === "bebidas" ? [] : [{ station: item.station, label: item.name, seconds: item.seconds }]);
    for (const part of parts) {
      const current = byStation.get(part.station);
      if (current) {
        current.seconds += part.seconds;
        current.label += ` + ${part.label}`;
      } else {
        byStation.set(part.station, { ...part });
      }
    }
  }
  const tasks = [...byStation.values()];
  const byId = new Map(tasks.map((task) => [task.station, task.seconds]));
  const slowest = Math.max((byId.get("parrilla") ?? 0) + (byId.get("montaje") ?? 0), byId.get("fritos") ?? 0);
  return {
    id: sequence,
    code: `K-${1000 + ((sequence * 137) % 9000)}`,
    items,
    totalCents: items.reduce((sum, item) => sum + item.priceCents, 0),
    cookSeconds: slowest + ASSEMBLY_SECONDS,
    tasks,
    includesDrink: items.some((item) => item.includesDrink),
  };
}

/** Un solo pedido para todo el grupo: un plato principal por persona y bebida para cada uno. */
export function createGroupOrder(sequence: number, partySize: number, random: () => number = Math.random): DemoOrder {
  const size = Math.max(1, Math.min(6, Math.floor(partySize)));
  const order = createRandomOrder(sequence, random);
  if (size === 1) return order;
  const items = [...order.items];
  for (let i = 1; i < size; i++) {
    const main = DEMO_MENU[Math.floor(random() * 3)];
    items.push(main);
    if (!main.includesDrink) items.push(DEMO_MENU[5]);
  }
  const byStation = new Map<DemoStation, DemoKitchenTask>();
  for (const item of items) {
    const parts = item.components ?? (item.station === "bebidas" ? [] : [{ station: item.station, label: item.name, seconds: item.seconds }]);
    for (const part of parts) {
      const current = byStation.get(part.station);
      if (current) { current.seconds += part.seconds; current.label += ` + ${part.label}`; }
      else byStation.set(part.station, { ...part });
    }
  }
  const tasks = [...byStation.values()];
  const byId = new Map(tasks.map((task) => [task.station, task.seconds]));
  const slowest = Math.max((byId.get("parrilla") ?? 0) + (byId.get("montaje") ?? 0), byId.get("fritos") ?? 0);
  return {
    ...order,
    items,
    totalCents: items.reduce((sum, item) => sum + item.priceCents, 0),
    cookSeconds: slowest + ASSEMBLY_SECONDS,
    tasks,
    includesDrink: true,
  };
}

export function formatEuro(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function stationLabel(station: DemoStation): string {
  return { parrilla: "Parrilla", montaje: "Montaje hamburguesas", fritos: "Fritos" }[station];
}

export function orderStatusLabel(status: string): string {
  return {
    pidiendo: "Pidiendo",
    recibido: "Recibido en cocina",
    cocinando: "Cocinando",
    montando: "Montando bandeja",
    listo: "Listo para recoger",
    entregado: "Entregado",
  }[status] ?? status;
}

export type DemoSupplyId =
  | "carne" | "pan" | "queso" | "verdura" | "patatas" | "croquetas"
  | "aceite" | "vasos" | "bebida" | "hielo" | "salsas" | "servilletas" | "bolsas" | "limpieza";

export type DemoSupply = {
  id: DemoSupplyId;
  label: string;
  unit: string;
  /** Dónde se usa: estación de cocina, bebidas, sala o caja. */
  place: DemoStation | "bebidas" | "sala" | "caja";
  /** Existencias listas para usar en el puesto. */
  station: number;
  /** Existencias guardadas en almacén/nevera/congelador. */
  warehouse: number;
  /** Por debajo de esto en el puesto toca reponer desde almacén. */
  lowAt: number;
  /** Cantidad que trae una caja/bolsa al reponer. */
  pack: number;
  storage: "almacén" | "nevera" | "congelador";
};

export const DEMO_SUPPLIES: DemoSupply[] = [
  { id: "carne", label: "Carne", unit: "uds.", place: "parrilla", station: 14, warehouse: 36, lowAt: 6, pack: 12, storage: "nevera" },
  { id: "pan", label: "Pan", unit: "uds.", place: "montaje", station: 14, warehouse: 36, lowAt: 6, pack: 12, storage: "almacén" },
  { id: "queso", label: "Queso", unit: "lonchas", place: "montaje", station: 18, warehouse: 40, lowAt: 7, pack: 16, storage: "nevera" },
  { id: "verdura", label: "Verdura", unit: "raciones", place: "montaje", station: 12, warehouse: 28, lowAt: 5, pack: 10, storage: "nevera" },
  { id: "patatas", label: "Patatas", unit: "raciones", place: "fritos", station: 14, warehouse: 38, lowAt: 6, pack: 12, storage: "congelador" },
  { id: "croquetas", label: "Croquetas", unit: "raciones", place: "fritos", station: 10, warehouse: 28, lowAt: 5, pack: 10, storage: "congelador" },
  { id: "aceite", label: "Aceite", unit: "usos", place: "fritos", station: 18, warehouse: 30, lowAt: 6, pack: 12, storage: "almacén" },
  { id: "vasos", label: "Vasos", unit: "uds.", place: "bebidas", station: 22, warehouse: 60, lowAt: 8, pack: 24, storage: "almacén" },
  { id: "bebida", label: "Bebida", unit: "vasos", place: "bebidas", station: 26, warehouse: 60, lowAt: 9, pack: 24, storage: "almacén" },
  { id: "hielo", label: "Hielo", unit: "vasos", place: "bebidas", station: 24, warehouse: 54, lowAt: 8, pack: 20, storage: "congelador" },
  { id: "salsas", label: "Salsas", unit: "sobres", place: "sala", station: 28, warehouse: 70, lowAt: 9, pack: 24, storage: "almacén" },
  { id: "servilletas", label: "Servilletas", unit: "uds.", place: "sala", station: 30, warehouse: 80, lowAt: 10, pack: 30, storage: "almacén" },
  { id: "bolsas", label: "Bolsas", unit: "uds.", place: "caja", station: 16, warehouse: 44, lowAt: 6, pack: 16, storage: "almacén" },
  { id: "limpieza", label: "Limpieza", unit: "usos", place: "sala", station: 14, warehouse: 30, lowAt: 5, pack: 10, storage: "almacén" },
];

export function createDemoSupplies(): DemoSupply[] {
  return DEMO_SUPPLIES.map((supply) => ({ ...supply }));
}

/** Ingredientes que consume una tarea al empezar, según lo que cocina. */
export function taskConsumption(task: DemoKitchenTask): Partial<Record<DemoSupplyId, number>> {
  const label = task.label.toLowerCase();
  const count = (word: string) => label.split(word).length - 1;
  const burgers = count("carne") || count("montar hamburguesa");
  const fries = count("patatas");
  const croquettes = count("croquetas");
  const salads = count("ensalada");
  if (task.station === "parrilla") return burgers ? { carne: burgers } : {};
  if (task.station === "fritos") {
    return {
      ...(fries ? { patatas: fries } : {}),
      ...(croquettes ? { croquetas: croquettes } : {}),
      ...((fries || croquettes) ? { aceite: 1 } : {}),
    };
  }
  const cheese = label.includes("alergia sin queso") ? 0 : burgers;
  return {
    ...(burgers ? { pan: burgers, verdura: burgers } : {}),
    ...(cheese ? { queso: cheese } : {}),
    ...(salads ? { verdura: salads } : {}),
  };
}

export function supplyById(supplies: DemoSupply[], id: DemoSupplyId): DemoSupply {
  return supplies.find((supply) => supply.id === id)!;
}

export function missingSupplies(
  supplies: DemoSupply[],
  consumption: Partial<Record<DemoSupplyId, number>>,
): DemoSupply[] {
  return (Object.entries(consumption) as [DemoSupplyId, number][])
    .filter(([id, amount]) => supplyById(supplies, id).station < amount)
    .map(([id]) => supplyById(supplies, id));
}

/** Descuenta solo si hay de todo; si falta algo no toca nada. */
export function consumeSupplies(
  supplies: DemoSupply[],
  consumption: Partial<Record<DemoSupplyId, number>>,
): boolean {
  if (missingSupplies(supplies, consumption).length) return false;
  for (const [id, amount] of Object.entries(consumption) as [DemoSupplyId, number][]) {
    supplyById(supplies, id).station -= amount;
  }
  return true;
}

/** Mueve una caja del almacén al puesto. Devuelve cuánto se movió. */
export function restockSupply(supply: DemoSupply): number {
  const moved = Math.min(supply.pack, supply.warehouse);
  supply.warehouse -= moved;
  supply.station += moved;
  return moved;
}

export function lowSupplies(supplies: DemoSupply[]): DemoSupply[] {
  return supplies.filter((supply) => supply.station <= supply.lowAt);
}

export function warehouseLow(supplies: DemoSupply[]): DemoSupply[] {
  return supplies.filter((supply) => supply.warehouse <= supply.pack);
}

/** El proveedor repone el almacén; no toca lo que hay en los puestos. */
export function receiveSupplierDelivery(supplies: DemoSupply[]): number {
  let boxes = 0;
  for (const supply of supplies) {
    if (supply.warehouse <= supply.pack * 2) {
      supply.warehouse += supply.pack * 3;
      boxes += 1;
    }
  }
  return boxes;
}

export type DemoBinId = "organico" | "envases" | "papel";
export type DemoBins = Record<DemoBinId, number>; // 0..100 % lleno

export const BIN_LABELS: Record<DemoBinId, string> = {
  organico: "Orgánico",
  envases: "Envases",
  papel: "Papel",
};

export function createDemoBins(): DemoBins {
  return { organico: 12, envases: 9, papel: 7 };
}

/** Restos de una bandeja al terminar de comer. */
export function addTrayWaste(bins: DemoBins, withDrink: boolean): DemoBins {
  bins.organico = Math.min(100, bins.organico + 9);
  bins.envases = Math.min(100, bins.envases + (withDrink ? 8 : 4));
  bins.papel = Math.min(100, bins.papel + 5);
  return bins;
}

/** Merma de cocina: algo se cae, se quema o caduca. */
export function addKitchenWaste(bins: DemoBins): DemoBins {
  bins.organico = Math.min(100, bins.organico + 6);
  bins.papel = Math.min(100, bins.papel + 2);
  return bins;
}

export function fullestBin(bins: DemoBins): { id: DemoBinId; level: number } {
  return (Object.entries(bins) as [DemoBinId, number][])
    .map(([id, level]) => ({ id, level }))
    .sort((a, b) => b.level - a.level)[0];
}

export function emptyBin(bins: DemoBins, id: DemoBinId): void {
  bins[id] = 0;
}

export type DemoLaneId = "hamburguesas" | "ensalada" | "patatas" | "croquetas";
export const LANE_LABELS: Record<DemoLaneId, string> = {
  hamburguesas: "Hamburguesas",
  ensalada: "Ensalada",
  patatas: "Patatas",
  croquetas: "Croquetas",
};
export const LANE_CAPACITY = 6;

export type DemoOrderBox = {
  id: string;
  label: string;
  lane: DemoLaneId;
  station: DemoStation;
  /** Posición de esta caja dentro del pedido: 1/2, 2/2... */
  position: number;
  total: number;
  /** Si viene de un menú, posición del menú: Menú 1/2, Menú 2/2. */
  menuPosition?: number;
  menuTotal?: number;
  modifications: string;
};

/**
 * Cajas etiquetadas de un pedido. Cada producto que sale de cocina lleva su
 * caja con código, producto, modificaciones y posición. La bebida no lleva
 * caja: se la pone el cliente en autoservicio.
 */
export function createOrderBoxes(order: DemoOrder, allergy = false): DemoOrderBox[] {
  const menus = order.items.filter((item) => item.id.startsWith("menu-"));
  const boxes: Omit<DemoOrderBox, "position" | "total">[] = [];
  let menuIndex = 0;
  for (const item of order.items) {
    if (item.station === "bebidas") continue;
    const isMenu = item.id.startsWith("menu-");
    if (isMenu) menuIndex += 1;
    const menuFields = isMenu ? { menuPosition: menuIndex, menuTotal: menus.length } : {};
    const modifications = allergy && item.id.includes("hamburguesa") ? "ALERGIA · sin queso" : "Sin cambios";
    if (item.id === "menu-hamburguesa" || item.id === "hamburguesa") {
      boxes.push({ id: `${order.code}-h${boxes.length}`, label: "Hamburguesa", lane: "hamburguesas", station: "montaje", modifications, ...menuFields });
      if (item.id === "menu-hamburguesa") {
        boxes.push({ id: `${order.code}-p${boxes.length}`, label: "Patatas del menú", lane: "patatas", station: "fritos", modifications: "Sin cambios", ...menuFields });
      }
    } else if (item.id === "menu-ensalada") {
      boxes.push({ id: `${order.code}-e${boxes.length}`, label: "Ensalada", lane: "ensalada", station: "montaje", modifications: "Sin cambios", ...menuFields });
      boxes.push({ id: `${order.code}-p${boxes.length}`, label: "Patatas del menú", lane: "patatas", station: "fritos", modifications: "Sin cambios", ...menuFields });
    } else if (item.id === "patatas") {
      boxes.push({ id: `${order.code}-p${boxes.length}`, label: "Patatas", lane: "patatas", station: "fritos", modifications: "Sin cambios" });
    } else if (item.id === "croquetas") {
      boxes.push({ id: `${order.code}-c${boxes.length}`, label: "Croquetas", lane: "croquetas", station: "fritos", modifications: "Sin cambios" });
    }
  }
  return boxes.map((box, index) => ({ ...box, position: index + 1, total: boxes.length }));
}

export function boxLabelText(orderCode: string, box: DemoOrderBox): string {
  const menu = box.menuPosition ? ` · Menú ${box.menuPosition}/${box.menuTotal}` : "";
  return `${orderCode} · ${box.label}${menu} · ${box.position}/${box.total} · ${box.modifications}`;
}

export type DemoLogEvent = {
  /** Segundos de restaurante desde que abrió la simulación. */
  t: number;
  type: string;
  detail: string;
};

export function formatSimClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const sec = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function classifyLogEvent(detail: string): string {
  const text = detail.toLowerCase();
  if (/cuello de botella|carril.*lleno|falta la caja/.test(text)) return "cuello-botella";
  if (/proveedor|almacén|nevera|congelador|repone|repuesto|falta .* en|sin .* ni en/.test(text)) return "stock";
  if (/cubo|basura|restos separados|merma|caducidad|aceite/.test(text)) return "basura-mermas";
  if (/mesa|sentado|sienta|comer|bandeja/.test(text) && !/monta la bandeja|bandeja montada/.test(text)) return "mesas";
  if (/tarea|planificación|apertura|mise en place|cierre|turno/.test(text)) return "planificación";
  if (/descanso|rotación|fichado|vuelve|ayuda en|polivalente/.test(text)) return "personal";
  if (/incidencia|derrame|averiado|appcc|baños/.test(text)) return "incidencias";
  if (/online|rider/.test(text)) return "online";
  if (/caja|arqueo|efectivo|tarjeta/.test(text)) return "caja";
  if (/carril|dispensador|cajas etiquetadas|monta la bandeja|bandeja montada/.test(text)) return "dispensador";
  if (/parrilla|montaje|fritos|cocina|comanda/.test(text)) return "cocina";
  if (/cliente|grupo|entrado|pedido|listo|entregado|recoge|bebida/.test(text)) return "clientes-pedidos";
  return "operación";
}

export type DemoLogSummary = {
  dayPhase?: string; dayClock?: string; dayComplete?: boolean;
  tasksDone?: number; tasksTotal?: number; tasksCurrent?: string[];
  staffSchedule?: string; cashCents?: number; cardCents?: number; onlineCents?: number;
  stockFinal?: string[];
  salesCents: number;
  served: number;
  active: number;
  averageWaitSeconds: number;
  stationQueues: Record<DemoStation, { max: number; average: number }>;
  laneFull: number;
  missingSupply: number;
  dirtyTables: number;
  bins: DemoBins;
  wasteKg: number;
  helpMoves?: number;
  profitability?: Profitability;
  profitAssumptions?: ProfitAssumptions;
};

export function bottleneckRecommendations(summary: DemoLogSummary): string[] {
  const recommendations: string[] = [];
  (Object.keys(summary.stationQueues) as DemoStation[]).forEach((station) => {
    const queue = summary.stationQueues[station];
    if (queue.max >= 5 || queue.average >= 2.5) {
      recommendations.push(`Añadir una persona en ${stationLabel(station).toLowerCase()} en hora punta: cola máxima ${queue.max}, media ${queue.average.toFixed(1).replace(".", ",")}.`);
    }
  });
  if (summary.laneFull > 0) recommendations.push("Segundo montador de pedidos TPV o carriles más largos: el dispensador se llenó y paró a cocina.");
  if (summary.missingSupply > 0) recommendations.push("Reponer antes y subir stock mínimo: cocina esperó por ingredientes.");
  if (summary.dirtyTables >= 2 || Math.max(summary.bins.organico, summary.bins.envases, summary.bins.papel) >= 72) {
    recommendations.push("Refuerzo de sala en hora punta: mesas sucias o cubos llenos frenan la rotación.");
  }
  if (summary.averageWaitSeconds > 600) recommendations.push("Limitar entrada/online cuando cocina sature o avisar tiempo real antes de pedir: la espera media pasa de 10 minutos.");
  if (!recommendations.length) recommendations.push("Personal suficiente para este ritmo; mantener reposición y limpieza antes de que se acumulen.");
  return recommendations;
}

export function logToMarkdown(events: DemoLogEvent[], summary: DemoLogSummary): string {
  const lines = [
    "# KANTADO 3D · Registro de simulación",
    "",
    `- Jornada: 12:00-23:30 · hora al descargar ${summary.dayClock ?? "—"} · ${summary.dayPhase ?? ""}${summary.dayComplete ? " · COMPLETA" : ""}`,
    `- Planificación: ${summary.tasksDone ?? 0}/${summary.tasksTotal ?? 0} tareas hechas${summary.tasksCurrent?.length ? ` · en curso: ${summary.tasksCurrent.join("; ")}` : ""}`,
    `- Turno: ${summary.staffSchedule ?? "—"}`,
    `- Ventas: ${formatEuro(summary.salesCents)} · efectivo ${formatEuro(summary.cashCents ?? 0)} · tarjeta ${formatEuro(summary.cardCents ?? 0)} · online ${formatEuro(summary.onlineCents ?? 0)}`,
    `- Entregados: ${summary.served}`,
    `- En marcha al descargar: ${summary.active}`,
    `- Espera media: ${summary.averageWaitSeconds ? formatClock(summary.averageWaitSeconds) : "—"}`,
    `- Mermas: ${summary.wasteKg.toFixed(2).replace(".", ",")} kg`,
    ...(summary.profitability ? [
      "", "## Rentabilidad (supuestos editables, no datos reales)", "",
      `- Ventas sin IVA: ${formatEuro(summary.profitability.netSalesCents)}`,
      `- Ingredientes/receta: ${formatEuro(summary.profitability.ingredientCents)}`,
      `- Mermas: ${formatEuro(summary.profitability.wasteCents)}`,
      `- Comisiones: ${formatEuro(summary.profitability.commissionCents)}`,
      `- Personal: ${summary.profitability.staffHours.toFixed(2).replace(".", ",")} h fichadas · ${formatEuro(summary.profitability.laborCents)}`,
      `- Alquiler/energía/consumibles: ${formatEuro(summary.profitability.fixedCents)}`,
      `- Margen bruto: ${formatEuro(summary.profitability.grossMarginCents)} (${summary.profitability.grossMarginPercent.toFixed(1).replace(".", ",")}%)`,
      `- Resultado ${summary.dayComplete ? "del día" : "sesión"}: ${formatEuro(summary.profitability.resultCents)} · ${formatEuro(summary.profitability.resultPerHourCents)}/h${summary.dayComplete ? "" : ` · proyección día ${formatEuro(summary.profitability.resultPerDayCents)}`}`,
      `- Punto de equilibrio: ${summary.profitability.breakEvenOrdersPerHour ? summary.profitability.breakEvenOrdersPerHour.toFixed(1).replace(".", ",") : "—"} pedidos/h`,
      `- Supuestos: ${JSON.stringify(summary.profitAssumptions)}`,
    ] : []),
    `- Cubos: orgánico ${summary.bins.organico}% · envases ${summary.bins.envases}% · papel ${summary.bins.papel}%`,
    ...(summary.stockFinal?.length ? ["", "## Stock final", "", ...summary.stockFinal.map((line) => `- ${line}`)] : []),
    "",
    "## Cuellos de botella",
    "",
    ...(Object.keys(summary.stationQueues) as DemoStation[]).map((station) =>
      `- ${stationLabel(station)}: cola máxima ${summary.stationQueues[station].max}, media ${summary.stationQueues[station].average.toFixed(1).replace(".", ",")}`),
    `- Carril lleno: ${summary.laneFull} veces`,
    `- Falta de ingrediente: ${summary.missingSupply} veces`,
    `- Mesas sucias al descargar: ${summary.dirtyTables}`,
    `- Cambios de puesto polivalentes: ${summary.helpMoves ?? 0}`,
    "",
    "## Recomendaciones de personal y operación",
    "",
    ...bottleneckRecommendations(summary).map((item) => `- ${item}`),
    "",
    "## Eventos",
    "",
    "| Hora simulada | Tipo | Evento |",
    "|---|---|---|",
    ...events.map((event) => `| ${formatDayClock(event.t)} | ${event.type} | ${event.detail.replaceAll("|", "\\|")} |`),
    "",
  ];
  return lines.join("\n");
}

export function logToCsv(events: DemoLogEvent[]): string {
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
  return [
    "hora,segundos_desde_apertura,tipo,evento",
    ...events.map((event) => [formatDayClock(event.t), String(Math.floor(event.t)), escape(event.type), escape(event.detail)].join(",")),
  ].join("\n");
}

export function logToJson(events: DemoLogEvent[], summary: DemoLogSummary): string {
  return JSON.stringify({
    generado: "KANTADO 3D",
    resumen: {
      ventasCentimos: summary.salesCents,
      entregados: summary.served,
      enMarcha: summary.active,
      esperaMediaSegundos: Math.round(summary.averageWaitSeconds),
      colasPorEstacion: summary.stationQueues,
      carrilLlenoVeces: summary.laneFull,
      faltaIngredienteVeces: summary.missingSupply,
      mesasSucias: summary.dirtyTables,
      cubos: summary.bins,
      mermasKg: Number(summary.wasteKg.toFixed(2)),
      recomendaciones: bottleneckRecommendations(summary),
      rentabilidad: summary.profitability ?? null,
      supuestosRentabilidad: summary.profitAssumptions ?? null,
    },
    jornada: { apertura: "12:00", cierre: "23:30", horaAlDescargar: summary.dayClock ?? null, fase: summary.dayPhase ?? null, completa: !!summary.dayComplete, tareasHechas: summary.tasksDone ?? 0, tareasTotal: summary.tasksTotal ?? 0, tareasEnCurso: summary.tasksCurrent ?? [], turno: summary.staffSchedule ?? null, caja: { efectivoCentimos: summary.cashCents ?? 0, tarjetaCentimos: summary.cardCents ?? 0, onlineCentimos: summary.onlineCents ?? 0 }, stockFinal: summary.stockFinal ?? [] },
    eventos: events.map((event) => ({ hora: formatDayClock(event.t), horaSimulada: formatDayClock(event.t), segundosDesdeApertura: Math.floor(event.t), tipo: event.type, evento: event.detail })),
  }, null, 2);
}
export function assemblyStepLabel(task: { label: string; total: number; remaining: number }, allergy: boolean): string {
  const progress = 1 - task.remaining / task.total;
  if (/ensalada/i.test(task.label)) {
    return progress < 0.25 ? "cuenco y lechuga" : progress < 0.5 ? "tomate y verdura" : progress < 0.75 ? "aliño" : "tapa, caja y etiqueta";
  }
  const steps = allergy
    ? ["pan inferior", "salsa", "lechuga y tomate", "ALERGIA: sin queso, utensilios limpios", "carne de parrilla", "tapa", "caja y etiqueta"]
    : ["pan inferior", "salsa", "lechuga y tomate", "queso", "carne de parrilla", "tapa", "caja y etiqueta"];
  return steps[Math.min(steps.length - 1, Math.floor(progress * steps.length))];
}


export type ProfitAssumptions = {
  vatPercent: number;
  staffCount: number;
  staffHourCostCents: number; // coste empresa por hora y persona, supuesto editable
  rentHourCents: number;
  energyHourCents: number;
  consumablesHourCents: number;
  wastePercent: number;
  wasteKgCostCents: number;
  cardCommissionPercent: number;
  onlineCommissionPercent: number;
  hoursPerDay: number;
  recipeCostCents: Record<string, number>;
};

export const DEFAULT_PROFIT_ASSUMPTIONS: ProfitAssumptions = {
  vatPercent: 10,
  staffCount: 5,
  staffHourCostCents: 1600,
  rentHourCents: 1200,
  energyHourCents: 450,
  consumablesHourCents: 250,
  wastePercent: 4,
  wasteKgCostCents: 350,
  cardCommissionPercent: 0.8,
  onlineCommissionPercent: 15,
  hoursPerDay: 11.5,
  recipeCostCents: {
    "menu-hamburguesa": 390, hamburguesa: 300, "menu-ensalada": 330,
    patatas: 95, croquetas: 210, bebida: 45,
  },
};

export type ProfitInput = {
  salesGrossCents: number; cashCents: number; cardCents: number; onlineCents: number;
  orders: number; delivered: number; elapsedSeconds: number; wasteKg: number; staffHoursOverride?: number;
  itemCounts: Record<string, number>;
};

export function calculateProfitability(input: ProfitInput, a: ProfitAssumptions) {
  const hours = Math.max(input.elapsedSeconds, 1) / 3600;
  const netSalesCents = Math.round(input.salesGrossCents / (1 + a.vatPercent / 100));
  const ingredientCents = Object.entries(input.itemCounts)
    .reduce((sum, [id, qty]) => sum + (a.recipeCostCents[id] ?? 0) * qty, 0);
  const wasteCents = Math.round(ingredientCents * a.wastePercent / 100 + input.wasteKg * a.wasteKgCostCents);
  const commissionCents = Math.round(
    Math.max(0, input.cardCents - input.onlineCents) * a.cardCommissionPercent / 100
    + input.onlineCents * a.onlineCommissionPercent / 100,
  );
  const staffHours = input.staffHoursOverride ?? a.staffCount * hours;
  const laborCents = Math.round(staffHours * a.staffHourCostCents);
  const fixedCents = Math.round(hours * (a.rentHourCents + a.energyHourCents + a.consumablesHourCents));
  const grossMarginCents = netSalesCents - ingredientCents - wasteCents - commissionCents;
  const resultCents = grossMarginCents - laborCents - fixedCents;
  const contributionPerOrderCents = input.orders ? grossMarginCents / input.orders : 0;
  const fixedHourCents = (hours ? staffHours / hours : a.staffCount) * a.staffHourCostCents + a.rentHourCents + a.energyHourCents + a.consumablesHourCents;
  return {
    hours, netSalesCents, ingredientCents, wasteCents, commissionCents,
    staffHours, laborCents, fixedCents, grossMarginCents, resultCents,
    grossMarginPercent: netSalesCents ? grossMarginCents / netSalesCents * 100 : 0,
    resultPerHourCents: Math.round(resultCents / hours),
    resultPerDayCents: input.elapsedSeconds >= DAY_DURATION_SECONDS ? resultCents : Math.round(resultCents / hours * a.hoursPerDay),
    ordersPerHour: input.orders / hours,
    breakEvenOrdersPerHour: contributionPerOrderCents > 0 ? fixedHourCents / contributionPerOrderCents : null,
    contributionPerOrderCents: Math.round(contributionPerOrderCents),
    fixedHourCents,
  };
}
export type Profitability = ReturnType<typeof calculateProfitability>;

export const DAY_OPEN_SECONDS = 12 * 3600;
export const DAY_CLOSE_SECONDS = 23.5 * 3600;
export const DAY_DURATION_SECONDS = DAY_CLOSE_SECONDS - DAY_OPEN_SECONDS;
export const LAST_ORDER_ELAPSED = DAY_DURATION_SECONDS - 20 * 60;

export function formatDayClock(elapsedSeconds: number): string {
  return formatSimClock(Math.min(DAY_CLOSE_SECONDS, DAY_OPEN_SECONDS + Math.max(0, elapsedSeconds)));
}

export function dayPhase(elapsedSeconds: number): string {
  const h = 12 + elapsedSeconds / 3600;
  if (h < 12.17) return "Apertura y mise en place";
  if (h < 13) return "Comida · entrada";
  if (h < 15) return "Pico de comida";
  if (h < 16.5) return "Valle · descansos y reposición";
  if (h < 19.5) return "Tarde · preparación cena";
  if (h < 22.5) return "Pico de cena";
  if (h < 23.17) return "Últimos pedidos";
  if (h < 23.5) return "Cierre";
  return "Jornada cerrada · resumen disponible";
}

export function demandFactor(elapsedSeconds: number): number {
  const h = 12 + elapsedSeconds / 3600;
  if (h < 12.17 || h >= 23.17) return 0;
  if (h < 13) return 0.8;
  if (h < 15) return 1.6;
  if (h < 16.5) return 0.45;
  if (h < 19) return 0.65;
  if (h < 20) return 1;
  if (h < 22.5) return 1.55;
  return 0.55;
}

const STAFF_SCHEDULE = [
  { untilHour: 13, people: 5, label: "Turno mañana · apertura" },
  { untilHour: 15.5, people: 7, label: "Turno mañana + refuerzo comida" },
  { untilHour: 16.5, people: 5, label: "Solape mañana/tarde · descansos" },
  { untilHour: 19.5, people: 4, label: "Turno tarde · valle y mise en place cena" },
  { untilHour: 22.5, people: 7, label: "Turno tarde + refuerzo cena" },
  { untilHour: 23.5, people: 5, label: "Turno cierre" },
];

export function staffScheduled(elapsedSeconds: number): { people: number; label: string } {
  const h = 12 + Math.min(elapsedSeconds, DAY_DURATION_SECONDS) / 3600;
  return STAFF_SCHEDULE.find((slot) => h < slot.untilHour) ?? STAFF_SCHEDULE[STAFF_SCHEDULE.length - 1];
}

export function staffHoursUntil(elapsedSeconds: number): number {
  let remaining = Math.min(Math.max(0, elapsedSeconds), DAY_DURATION_SECONDS);
  let previousHour = 12;
  let hours = 0;
  for (const slot of STAFF_SCHEDULE) {
    const slotSeconds = (slot.untilHour - previousHour) * 3600;
    const used = Math.min(remaining, slotSeconds);
    hours += slot.people * used / 3600;
    remaining -= used;
    previousHour = slot.untilHour;
    if (remaining <= 0) break;
  }
  return hours;
}

export type DayTask = {
  id: string; start: number; minutes: number; title: string; owner: string; category: string;
};
const at = (hour: number, minute = 0) => (hour - 12) * 3600 + minute * 60;
export const DAY_TASKS: DayTask[] = [
  { id: "apertura-fichaje", start: at(12), minutes: 5, title: "Apertura: fichaje, encender equipos y revisar sala", owner: "Encargado / TPV", category: "apertura" },
  { id: "mise-cocina", start: at(12), minutes: 12, title: "Mise en place cocina: parrilla, montaje y fritos cargados", owner: "Cocina", category: "mise en place" },
  { id: "appcc-apertura", start: at(12, 3), minutes: 7, title: "APPCC apertura: nevera, congelador, aceite y caducidades", owner: "Encargado", category: "APPCC" },
  { id: "caja-apertura", start: at(12, 5), minutes: 5, title: "Caja: fondo inicial, datáfono y quioscos probados", owner: "Pedidos TPV", category: "caja" },
  { id: "sala-apertura", start: at(12, 5), minutes: 8, title: "Sala: mesas, bebidas, salsas, servilletas y baños", owner: "Sala", category: "limpieza" },
  { id: "proveedor-manana", start: at(12, 35), minutes: 15, title: "Proveedor mañana: recepción, lotes y almacén/cámara", owner: "Encargado + sala", category: "stock" },
  { id: "pre-pico-comida", start: at(12, 50), minutes: 10, title: "Antes pico comida: reponer carriles, bebidas y cubos vacíos", owner: "Todo el equipo", category: "pico" },
  { id: "refuerzo-comida", start: at(13), minutes: 150, title: "Refuerzo pico comida en cocina y montador TPV", owner: "Turno mañana + refuerzo", category: "turnos" },
  { id: "limpieza-comida", start: at(14), minutes: 20, title: "Limpieza continua comida: mesas, cubos, baños y derrames", owner: "Sala", category: "limpieza" },
  { id: "reposicion-15", start: at(15), minutes: 20, title: "Reposición tras comida y conteo rápido de stock crítico", owner: "Cocina + sala", category: "stock" },
  { id: "descansos-manana", start: at(15, 30), minutes: 60, title: "Descansos escalonados turno mañana sin dejar estaciones vacías", owner: "Encargado", category: "descansos" },
  { id: "arqueo-media", start: at(16), minutes: 10, title: "Arqueo parcial y cambio de turno mañana/tarde", owner: "TPV + encargado", category: "caja" },
  { id: "mise-cena", start: at(17, 30), minutes: 35, title: "Mise en place cena: carne, pan, patatas, bebidas y carriles", owner: "Turno tarde", category: "mise en place" },
  { id: "appcc-tarde", start: at(18, 15), minutes: 10, title: "APPCC tarde: temperaturas, aceite, limpieza y caducidades", owner: "Encargado", category: "APPCC" },
  { id: "descansos-tarde", start: at(18, 30), minutes: 45, title: "Descansos escalonados turno tarde antes de cena", owner: "Encargado", category: "descansos" },
  { id: "pre-pico-cena", start: at(19, 40), minutes: 15, title: "Antes pico cena: stock, cubos, bandejas, baños y online", owner: "Todo el equipo", category: "pico" },
  { id: "refuerzo-cena", start: at(19, 50), minutes: 160, title: "Refuerzo pico cena en cocina, TPV y sala", owner: "Turno tarde + refuerzo", category: "turnos" },
  { id: "limpieza-cena", start: at(21), minutes: 25, title: "Limpieza continua cena: mesas, cubos, baños y sala", owner: "Sala", category: "limpieza" },
  { id: "reposicion-22", start: at(22), minutes: 15, title: "Última reposición controlada para no sobrar al cierre", owner: "Cocina", category: "stock" },
  { id: "ultimos-pedidos", start: at(23, 10), minutes: 5, title: "Últimos pedidos y aviso de cierre a sala/online", owner: "TPV", category: "cierre" },
  { id: "cierre-cocina", start: at(23, 15), minutes: 15, title: "Cierre cocina: apagar, guardar producto, aceite y superficies", owner: "Cocina", category: "limpieza" },
  { id: "cierre-sala", start: at(23, 15), minutes: 15, title: "Cierre sala: mesas, sillas, bebidas, baños y suelo", owner: "Sala", category: "limpieza" },
  { id: "basura-cierre", start: at(23, 20), minutes: 10, title: "Basura al contenedor: orgánico, envases, papel y bandejas", owner: "Sala + encargado", category: "basura" },
  { id: "stock-final", start: at(23, 20), minutes: 10, title: "Stock final, mermas, caducidades y pedido para mañana", owner: "Encargado + cocina", category: "stock" },
  { id: "caja-cierre", start: at(23, 22), minutes: 8, title: "Cierre caja: arqueo, efectivo, tarjeta, online y diferencias", owner: "TPV + encargado", category: "caja" },
  { id: "appcc-cierre", start: at(23, 25), minutes: 5, title: "APPCC cierre: temperaturas finales y registro firmado", owner: "Encargado", category: "APPCC" },
];

export function dayTaskState(task: DayTask, elapsedSeconds: number): "pendiente" | "en curso" | "hecha" {
  if (elapsedSeconds >= task.start + task.minutes * 60) return "hecha";
  if (elapsedSeconds >= task.start) return "en curso";
  return "pendiente";
}
