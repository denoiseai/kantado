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
