export type DemoMenuItem = {
  id: string;
  name: string;
  priceCents: number;
  station: "plancha" | "fritura" | "frio";
  seconds: number;
};

export const DEMO_MENU: DemoMenuItem[] = [
  { id: "menu-hamburguesa", name: "Menú hamburguesa", priceCents: 1195, station: "plancha", seconds: 9 },
  { id: "hamburguesa", name: "Hamburguesa", priceCents: 895, station: "plancha", seconds: 7 },
  { id: "menu-ensalada", name: "Menú ensalada", priceCents: 1095, station: "frio", seconds: 6 },
  { id: "patatas", name: "Patatas", priceCents: 395, station: "fritura", seconds: 5 },
  { id: "croquetas", name: "Croquetas", priceCents: 650, station: "fritura", seconds: 7 },
  { id: "bebida", name: "Bebida", priceCents: 250, station: "frio", seconds: 2 },
];

export type DemoOrder = {
  id: number;
  code: string;
  items: DemoMenuItem[];
  totalCents: number;
  cookSeconds: number;
};

export function createRandomOrder(sequence: number, random: () => number = Math.random): DemoOrder {
  const main = DEMO_MENU[Math.floor(random() * 3)];
  const items = [main];
  if (random() < 0.55) items.push(DEMO_MENU[3 + Math.floor(random() * 2)]);
  if (random() < 0.7 && !main.id.startsWith("menu-")) items.push(DEMO_MENU[5]);
  const stationSeconds = new Map<string, number>();
  for (const item of items) {
    stationSeconds.set(item.station, (stationSeconds.get(item.station) ?? 0) + item.seconds);
  }
  return {
    id: sequence,
    code: `K-${1000 + ((sequence * 137) % 9000)}`,
    items,
    totalCents: items.reduce((sum, item) => sum + item.priceCents, 0),
    cookSeconds: Math.max(...stationSeconds.values()) + 2,
  };
}

export function formatEuro(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

export function orderStatusLabel(status: string): string {
  return {
    pidiendo: "Pidiendo en quiosco",
    recibido: "Recibido en cocina",
    cocinando: "Cocinando",
    listo: "Listo para recoger",
    entregado: "Entregado",
  }[status] ?? status;
}
