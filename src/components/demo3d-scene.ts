import * as THREE from "three";
import type { DemoLaneId, DemoOrderBox, DemoStation } from "@/lib/demo3d";
import { LANE_X as LAYOUT_LANE_X, LAYOUT, STATION_X, TABLE_CAPACITY, TABLES_XZ, WAIT_SPOTS_XZ } from "@/lib/demo3d-layout";
import type { Demo3DQuality } from "@/lib/demo3d-quality";
export { LAYOUT, STATION_X, TABLE_CAPACITY };

export type Person = ReturnType<typeof makePerson>;
export const COLORS = [0x2563eb, 0xdc2626, 0x16a34a, 0x9333ea, 0xea580c, 0x0891b2, 0xdb2777, 0x65a30d];
export const WAIT_SPOTS = WAIT_SPOTS_XZ.map(([x, z]) => new THREE.Vector3(x, 0, z));
export const TABLES = TABLES_XZ;
export const ASSEMBLY = new THREE.Vector3(LAYOUT.assemblerX, 0, LAYOUT.counterStaffZ);
export const PASS_BEHIND = new THREE.Vector3(LAYOUT.pickupX, 0, LAYOUT.counterStaffZ);
export const CAJA_HOME = ASSEMBLY.clone();
export const ORDER_STAFF = new THREE.Vector3(LAYOUT.orderCounterX, 0, LAYOUT.counterStaffZ);
export const PICKUP_SPOTS = [4.6, 5.4, 6.2].map((x) => new THREE.Vector3(x, 0, LAYOUT.counterCustomerZ));

let quality: Demo3DQuality | null = null;
const materialCache = new Map<string, THREE.Material>();
const geometryCache = new Map<string, THREE.BufferGeometry>();
const labelTextureCache = new Map<string, THREE.CanvasTexture>();
const labelTextBySprite = new WeakMap<THREE.Sprite, string>();

export function setDemo3DQuality(next: Demo3DQuality) {
  quality = next;
}
export function isDemo3DLite() {
  return quality?.lite ?? false;
}
function sharedGeometry<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const cached = geometryCache.get(key) as T | undefined;
  if (cached) return cached;
  const geometry = create();
  geometry.userData.shared = true;
  geometryCache.set(key, geometry);
  return geometry;
}
export function material(color: number, roughness = 0.85) {
  const key = `${quality?.lite ? "lambert" : "standard"}:${color}:${roughness}`;
  const cached = materialCache.get(key);
  if (cached) return cached;
  const created = quality?.lite
    ? new THREE.MeshLambertMaterial({ color })
    : new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
  created.userData.shared = true;
  materialCache.set(key, created);
  return created;
}
export function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], color: number) {
  const geometry = sharedGeometry(`box:${size.join(",")}`, () => new THREE.BoxGeometry(...size));
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(...pos); mesh.castShadow = !quality?.lite; mesh.receiveShadow = !quality?.lite;
  parent.add(mesh); return mesh;
}
export function cylinder(parent: THREE.Object3D, radius: number, height: number, pos: [number, number, number], color: number) {
  const segments = quality?.lite ? 10 : 18;
  const geometry = sharedGeometry(`cyl:${radius},${height},${segments}`, () => new THREE.CylinderGeometry(radius, radius, height, segments));
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(...pos); mesh.castShadow = !quality?.lite; mesh.receiveShadow = !quality?.lite;
  parent.add(mesh); return mesh;
}
export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
    if (!object.geometry?.userData.shared) object.geometry?.dispose?.();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((entry) => {
      if (!entry || entry.userData.shared) return;
      const map = (entry as THREE.MeshBasicMaterial).map;
      if (map && !map.userData.shared) map.dispose();
      entry.dispose();
    });
  });
}
function labelTexture(text: string, background: string, foreground: string) {
  const width = quality?.labelCanvasWidth ?? 512;
  const key = `${width}:${background}:${foreground}:${text}`;
  const cached = labelTextureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = width / 4;
  const ctx = canvas.getContext("2d")!;
  const unit = width / 512;
  ctx.fillStyle = background; ctx.beginPath(); ctx.roundRect(8 * unit, 18 * unit, 496 * unit, 92 * unit, 28 * unit); ctx.fill();
  ctx.fillStyle = foreground; ctx.font = `800 ${50 * unit}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, width / 2, 66 * unit, 480 * unit);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.shared = true;
  labelTextureCache.set(key, texture);
  if (labelTextureCache.size > 160) {
    const oldest = labelTextureCache.keys().next().value as string;
    labelTextureCache.get(oldest)?.dispose();
    labelTextureCache.delete(oldest);
  }
  return texture;
}
export function textSprite(text: string, scale = 1, background = "#21160a", foreground = "#ffffff") {
  const texture = labelTexture(text, background, foreground);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(1.55 * scale, 0.39 * scale, 1);
  labelTextBySprite.set(sprite, `${background}:${foreground}:${text}`);
  return sprite;
}
export function setLabel(sprite: THREE.Sprite, text: string, background: string, foreground = "#ffffff") {
  const key = `${background}:${foreground}:${text}`;
  if (labelTextBySprite.get(sprite) === key) { sprite.visible = true; return; }
  labelTextBySprite.set(sprite, key);
  sprite.material.map = labelTexture(text, background, foreground);
  sprite.material.needsUpdate = true;
  sprite.visible = true;
}

export function makePerson(color: number, staff = false) {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body);
  const torso = new THREE.Mesh(sharedGeometry(`capsule:${quality?.lite ? 3 : 5}`, () => new THREE.CapsuleGeometry(0.28, 0.55, quality?.lite ? 3 : 5, quality?.lite ? 8 : 12)), material(color));
  torso.position.y = 1.05; torso.castShadow = !quality?.lite; body.add(torso);
  const head = new THREE.Mesh(sharedGeometry(`head:${quality?.lite ? 12 : 20}`, () => new THREE.SphereGeometry(0.27, quality?.lite ? 12 : 20, quality?.lite ? 9 : 16)), material(0xf2c49b));
  head.position.y = 1.78; head.castShadow = !quality?.lite; body.add(head);
  if (staff) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.16, 20), material(0xf59e0b));
    cap.position.y = 2.0; body.add(cap);
    box(body, [0.42, 0.55, 0.04], [0, 1.02, 0.29], 0xffffff);
  }
  const limb = (x: number, y: number, length: number, limbColor: number) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(sharedGeometry(`limb:${length}:${quality?.lite ? 6 : 8}`, () => new THREE.CapsuleGeometry(0.09, length, quality?.lite ? 2 : 4, quality?.lite ? 6 : 8)), material(limbColor));
    mesh.position.y = -length / 2; mesh.castShadow = !quality?.lite; pivot.add(mesh); body.add(pivot);
    return pivot;
  };
  const leftArm = limb(-0.38, 1.32, 0.48, color);
  const rightArm = limb(0.38, 1.32, 0.48, color);
  const leftLeg = limb(-0.16, 0.68, 0.48, 0x334155);
  const rightLeg = limb(0.16, 0.68, 0.48, 0x334155);
  const tray = new THREE.Group(); tray.position.set(0, 1.18, 0.48);
  box(tray, [0.78, 0.05, 0.52], [0, 0, 0], 0xb45309);
  box(tray, [0.34, 0.2, 0.34], [-0.18, 0.13, -0.05], 0xfacc15); // caja hamburguesa
  box(tray, [0.3, 0.05, 0.3], [-0.18, 0.26, -0.05], 0xffffff); // etiqueta
  box(tray, [0.24, 0.24, 0.18], [0.16, 0.15, -0.12], 0xdc2626); // patatas
  for (let i = 0; i < 5; i++) cylinder(tray, 0.025, 0.28, [0.08 + i * 0.045, 0.34, -0.12], 0xfde68a);
  cylinder(tray, 0.1, 0.3, [0.24, 0.18, 0.16], 0xffffff); // bebida
  cylinder(tray, 0.105, 0.05, [0.24, 0.35, 0.16], 0xdc2626);
  box(tray, [0.22, 0.03, 0.16], [-0.18, 0.05, 0.18], 0xffffff); // servilleta
  tray.visible = false; body.add(tray);
  const carry = new THREE.Group(); carry.position.set(0, 1.12, 0.45);
  box(carry, [0.5, 0.16, 0.38], [0, 0, 0], 0xfacc15);
  carry.visible = false; body.add(carry);
  const cup = new THREE.Group(); cup.position.set(0.42, 1.05, 0.34);
  cylinder(cup, 0.09, 0.26, [0, 0, 0], 0xffffff);
  cylinder(cup, 0.095, 0.05, [0, 0.15, 0], 0xdc2626);
  const straw = cylinder(cup, 0.018, 0.3, [0.04, 0.24, 0], 0x2563eb); straw.rotation.z = -0.25;
  cup.visible = false; body.add(cup);
  const bag = new THREE.Group(); bag.position.set(0, 1.02, 0.46);
  box(bag, [0.52, 0.62, 0.34], [0, 0, 0], 0xd6a35c);
  box(bag, [0.4, 0.08, 0.05], [0, 0.36, 0], 0x92400e);
  bag.visible = false; body.add(bag);
  const wheelchair = new THREE.Group();
  box(wheelchair, [0.62, 0.1, 0.58], [0, 0.52, 0], 0x1f2937);
  box(wheelchair, [0.62, 0.72, 0.1], [0, 0.92, -0.3], 0x1f2937);
  [-0.38, 0.38].forEach((x) => {
    const wheel = new THREE.Mesh(sharedGeometry(`wheel:${quality?.lite ? 14 : 24}`, () => new THREE.TorusGeometry(0.34, 0.045, quality?.lite ? 6 : 8, quality?.lite ? 14 : 24)), material(0x111827));
    wheel.position.set(x, 0.36, -0.08); wheel.rotation.y = Math.PI / 2; wheel.castShadow = !quality?.lite; wheelchair.add(wheel);
    const small = new THREE.Mesh(sharedGeometry(`wheel-small:${quality?.lite ? 12 : 18}`, () => new THREE.TorusGeometry(0.13, 0.035, quality?.lite ? 6 : 8, quality?.lite ? 12 : 18)), material(0x374151));
    small.position.set(x * 0.82, 0.14, 0.34); small.rotation.y = Math.PI / 2; wheelchair.add(small);
  });
  box(wheelchair, [0.5, 0.05, 0.24], [0, 0.14, 0.42], 0x475569);
  wheelchair.visible = false; group.add(wheelchair);
  const label = textSprite("", 0.52, "#ffffff", "#21160a");
  label.position.y = 2.38; label.visible = false; group.add(label);
  return { group, body, leftArm, rightArm, leftLeg, rightLeg, tray, carry, cup, bag, wheelchair, label };
}

export type Monitor = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
export function makeMonitor(scene: THREE.Scene, x: number, width: number): Monitor {
  box(scene, [width + 0.18, 2.28, 0.14], [x, 2.72, -8.38], 0x111827);
  const canvas = document.createElement("canvas"); canvas.width = quality?.monitorCanvasWidth ?? 1024; canvas.height = Math.round(canvas.width * 560 / 1024);
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.545),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  screen.position.set(x, 2.72, -8.29);
  scene.add(screen);
  return { canvas, ctx, texture };
}

export function buildRestaurant(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root);
  const signAt = (text: string, x: number, y: number, z: number, scale = 0.8, bg = "#21160a", fg = "#ffffff") => {
    if (quality?.lite && (scale < 0.7 || text.length > 30)) return null;
    const sign = textSprite(text, scale, bg, fg); sign.position.set(x, y, z); root.add(sign); return sign;
  };

  // Planta rectangular 24 x 17 m. Fondo de producción al norte (Z negativo),
  // sala y entrada al sur (Z positivo), pedido al oeste y recogida al este.
  const floor = new THREE.Mesh(new THREE.BoxGeometry(LAYOUT.floor.width, 0.18, LAYOUT.floor.depth), material(0xf3dfbd));
  floor.position.y = -0.09; floor.receiveShadow = true; root.add(floor);
  // Suelos por zona: producción gris, mostrador, sala cálida y entrada.
  box(root, [24, 0.025, 5.1], [0, 0.015, -5.95], 0xd7dde5); // cocina/almacén
  box(root, [24, 0.03, 1.55], [0, 0.02, -3.65], 0xe8dcc8); // banda mostrador
  box(root, [13.2, 0.025, 9.2], [4.1, 0.015, 3.9], 0xf7e7c8); // sala
  box(root, [7.2, 0.025, 9.2], [-7.9, 0.018, 3.9], 0xe7f0e4); // entrada/colas
  if (!quality?.lite) {
    for (let x = -11; x <= 11; x += 2) box(root, [0.035, 0.012, 16.6], [x, 0.04, 0], 0xe7c99b);
    for (let z = -8; z <= 8; z += 2) box(root, [23.6, 0.012, 0.035], [0, 0.042, z], 0xe7c99b);
  }
  // Pasillos principales marcados en el suelo.
  LAYOUT.diningAislesX.forEach((x) => box(root, [0.16, 0.035, 8.4], [x, 0.055, 3.85], 0xffffff));
  LAYOUT.diningAislesZ.forEach((z) => box(root, [13.0, 0.035, 0.16], [3.85, 0.056, z], 0xffffff));
  box(root, [18.5, 0.035, 0.18], [0.8, 0.055, LAYOUT.kitchenAisleZ], 0xffffff);
  box(root, [20.5, 0.035, 0.16], [0.6, 0.055, LAYOUT.rearCorridorZ], 0xffffff);

  // Cerramiento: fondo y laterales; frontal bajo con cristal y puerta al oeste.
  box(root, [24, 4.2, 0.25], [0, 2.1, -8.55], 0xfff3d6);
  box(root, [0.25, 3.6, 17], [-12.05, 1.8, 0], 0xffe4b5);
  box(root, [0.25, 3.6, 17], [12.05, 1.8, 0], 0xffe4b5);
  box(root, [7.4, 0.75, 0.18], [-8.1, 0.38, 8.55], 0xbae6fd);
  box(root, [13.2, 0.75, 0.18], [5.2, 0.38, 8.55], 0xbae6fd);
  box(root, [2.5, 0.08, 0.9], [LAYOUT.entrance.x, 0.06, 8.15], 0x16a34a);
  signAt("ENTRADA", LAYOUT.entrance.x, 1.25, 8.45, 0.9, "#16a34a");
  signAt("KANTADO", -9.7, 3.65, -8.25, 1.2, "#21160a", "#fbbf24");

  // RECEPCIÓN + ALMACÉN + CÁMARA: fondo oeste, junto a puerta trasera.
  box(root, [3.5, 0.06, 4.7], [-9.95, 0.06, -5.95], 0xcbd5e1);
  box(root, [1.25, 2.35, 1.05], [-11.15, 1.18, -7.65], 0xdbeafe);
  box(root, [0.95, 1.8, 0.08], [-11.15, 1.15, -7.08], 0x7dd3fc);
  signAt("CÁMARA 3°C", -11.05, 2.7, -7.45, 0.62, "#0369a1");
  box(root, [1.25, 2.35, 1.05], [-9.75, 1.18, -7.65], 0xe0f2fe);
  box(root, [0.95, 1.8, 0.08], [-9.75, 1.15, -7.08], 0x38bdf8);
  signAt("CONGELADOR", -9.65, 2.7, -7.45, 0.66, "#075985");
  for (let shelf = 0; shelf < 3; shelf++) {
    box(root, [0.75, 0.08, 3.1], [-11.45, 0.55 + shelf * 0.62, -5.15], 0x92400e);
    for (let i = 0; i < 5; i++) {
      box(root, [0.5, 0.42, 0.44], [-11.45, 0.82 + shelf * 0.62, -6.35 + i * 0.62],
        [0xd6a35c, 0xfacc15, 0x86efac][(shelf + i) % 3]);
    }
  }
  signAt("ALMACÉN SECO", -10.7, 2.55, -5.0, 0.72, "#92400e");
  box(root, [1.25, 2.25, 0.14], [-9.8, 1.13, -8.38], 0x475569);
  signAt("PROVEEDOR", -9.8, 2.62, -8.2, 0.62, "#475569");
  // Mesa de preparación entre almacén y línea caliente.
  box(root, [1.15, 1.0, 2.2], [-7.55, 0.52, -6.25], 0x94a3b8);
  box(root, [1.28, 0.12, 2.35], [-7.55, 1.08, -6.25], 0xe2e8f0);
  signAt("PREPARACIÓN", -7.55, 1.72, -6.25, 0.62, "#475569");

  // COCINA ABIERTA LINEAL: parrilla + fritos bajo campana, montaje frío, carriles y pase.
  box(root, [7.4, 1.05, 1.05], [-3.55, 0.55, -6.75], 0x475569);
  box(root, [7.6, 0.14, 1.18], [-3.55, 1.14, -6.75], 0xe2e8f0);
  box(root, [5.3, 0.55, 1.25], [-4.8, 2.72, -6.75], 0x64748b); // campana
  box(root, [0.55, 1.15, 0.55], [-4.8, 3.55, -6.75], 0x475569);
  signAt("CAMPANA · EXTRACCIÓN", -4.8, 3.22, -6.1, 0.58, "#475569");
  // Parrilla
  box(root, [2.0, 0.18, 0.9], [STATION_X.parrilla, 1.3, -6.75], 0x1f2937);
  for (let i = 0; i < 4; i++) cylinder(root, 0.22, 0.06, [STATION_X.parrilla - 0.68 + i * 0.45, 1.43, -6.75], 0xf97316);
  signAt("PARRILLA", STATION_X.parrilla, 2.05, -6.05, 0.72, "#991b1b");
  // Fritos con escurridor
  box(root, [1.75, 0.72, 0.9], [STATION_X.fritos, 1.55, -6.75], 0x94a3b8);
  box(root, [1.45, 0.12, 0.62], [STATION_X.fritos, 1.96, -6.75], 0xfacc15);
  box(root, [0.72, 0.1, 0.72], [STATION_X.fritos + 1.05, 1.28, -6.65], 0xfde68a);
  signAt("FRITOS", STATION_X.fritos, 2.32, -6.05, 0.72, "#ea580c");
  // Montaje con raíl frío de ingredientes
  box(root, [2.1, 0.12, 0.9], [STATION_X.montaje, 1.24, -6.55], 0xfde68a);
  box(root, [2.0, 0.52, 0.42], [STATION_X.montaje, 1.55, -7.05], 0xffffff);
  [-0.72, -0.36, 0, 0.36, 0.72].forEach((dx, i) =>
    box(root, [0.3, 0.18, 0.3], [STATION_X.montaje + dx, 1.88, -7.05],
      [0x22c55e, 0xef4444, 0xffffff, 0xfacc15, 0xf2c078][i]));
  signAt("MONTAJE HAMBURGUESAS", STATION_X.montaje, 2.32, -6.05, 0.78, "#b45309");
  signAt("COCINA ABIERTA", -3.4, 3.55, -5.9, 0.9, "#991b1b");
  signAt("ALMACÉN → PREP → PARRILLA/FRITOS → MONTAJE → CARRILES → RECOGIDA", 0.4, 3.05, -5.9, 0.62, "#21160a", "#fbbf24");

  // Lavado, residuos de cocina, oficina/descanso: fondo este, fuera del flujo de comida.
  box(root, [2.2, 1.0, 0.95], [8.55, 0.52, -7.65], 0x94a3b8);
  box(root, [1.85, 0.12, 0.68], [8.55, 1.08, -7.65], 0x7dd3fc);
  signAt("LAVADO", 8.55, 1.72, -7.45, 0.62, "#0369a1");
  box(root, [2.1, 2.35, 1.55], [10.75, 1.18, -7.55], 0xe7e5e4);
  box(root, [0.78, 1.75, 0.08], [10.35, 0.9, -6.72], 0x78716c);
  signAt("DESCANSO PERSONAL", 10.65, 2.72, -7.35, 0.62, "#475569");

  // MOSTRADOR CONTINUO: pedido oeste, carriles/pase centro, recogida este.
  box(root, [12.6, 1.05, 0.85], [1.65, 0.54, -3.7], 0x78350f);
  box(root, [12.8, 0.14, 1.0], [1.65, 1.12, -3.7], 0xfde68a);
  box(root, [7.8, 0.72, 0.07], [1.55, 1.72, -4.08], 0xbae6fd); // cristal bajo cocina abierta
  // TPV de pedido, separado de recogida.
  box(root, [0.9, 0.64, 0.08], [LAYOUT.orderCounterX, 1.52, -3.82], 0x111827);
  box(root, [0.72, 0.47, 0.035], [LAYOUT.orderCounterX, 1.52, -3.76], 0x38bdf8);
  box(root, [0.36, 0.5, 0.24], [LAYOUT.orderCounterX + 0.78, 1.34, -3.7], 0x1f2937);
  signAt("PEDIDOS TPV · CAJA", LAYOUT.orderCounterX, 2.28, -3.85, 0.82, "#21160a", "#fbbf24");
  signAt("RECOGIDA", LAYOUT.pickupX, 2.05, -3.55, 0.82, "#16a34a");
  // Estantería online junto a recogida, con puerta lateral para riders.
  box(root, [1.35, 1.65, 0.55], [LAYOUT.onlineX, 0.84, -3.7], 0x14532d);
  box(root, [1.12, 0.12, 0.44], [LAYOUT.onlineX, 1.32, -3.38], 0xbbf7d0);
  box(root, [1.12, 0.12, 0.44], [LAYOUT.onlineX, 0.86, -3.38], 0xbbf7d0);
  signAt("ONLINE · RIDER", LAYOUT.onlineX, 2.12, -3.55, 0.72, "#14532d");
  box(root, [0.14, 2.25, 1.25], [11.92, 1.13, -2.65], 0x14532d);
  signAt("PUERTA RIDER", 11.55, 2.55, -2.65, 0.58, "#14532d");
  // Puertas de personal a ambos extremos del mostrador.
  [-4.9, 8.2].forEach((x) => {
    box(root, [0.95, 0.08, 0.55], [x, 0.06, -3.7], 0x93c5fd);
    signAt("PERSONAL", x, 1.55, -3.55, 0.48, "#1d4ed8");
  });

  // QUIOSCOS junto a entrada/mostrador, con carriles de cola que no invaden sala.
  LAYOUT.kioskX.forEach((x) => {
    box(root, [0.85, 1.78, 0.55], [x, 0.9, LAYOUT.kioskZ], 0x21160a);
    const screen = box(root, [0.68, 1.08, 0.05], [x, 1.24, LAYOUT.kioskZ + 0.3], 0x38bdf8);
    screen.rotation.x = -0.08;
    box(root, [0.52, 0.18, 0.04], [x, 1.58, LAYOUT.kioskZ + 0.34], 0xf59e0b);
    box(root, [0.52, 0.13, 0.04], [x, 1.3, LAYOUT.kioskZ + 0.34], 0xffffff);
    box(root, [0.52, 0.13, 0.04], [x, 1.06, LAYOUT.kioskZ + 0.34], 0xffffff);
    [-0.62, 0.62].forEach((dx) => box(root, [0.07, 0.75, 3.6], [x + dx, 0.42, 1.65], 0x94a3b8));
  });
  signAt("QUIOSCOS", -7.65, 2.42, LAYOUT.kioskZ, 0.85, "#2563eb");
  signAt("PEDIR → ESPERAR → RECOGER", -4.2, 2.5, -1.65, 0.68, "#21160a", "#fbbf24");

  // BEBIDAS Y SALSAS: pared este, entre recogida y sala; nunca dentro de cocina.
  const drinks = new THREE.Group(); drinks.position.set(11.15, 0, LAYOUT.drinks.z); root.add(drinks);
  box(drinks, [0.9, 2.1, 2.55], [0, 1.06, 0], 0xdc2626);
  box(drinks, [0.1, 1.3, 2.3], [-0.49, 1.32, 0], 0x7f1d1d);
  [-0.82, -0.27, 0.27, 0.82].forEach((z, i) => {
    box(drinks, [0.16, 0.44, 0.36], [-0.56, 1.6, z], [0x2563eb, 0xf59e0b, 0x16a34a, 0x9333ea][i]);
    cylinder(drinks, 0.035, 0.22, [-0.62, 1.32, z], 0xe2e8f0);
    box(drinks, [0.36, 0.06, 0.42], [-0.58, 0.94, z], 0x334155);
  });
  for (let i = 0; i < 5; i++) cylinder(drinks, 0.09, 0.24, [-0.48, 0.72 + i * 0.03, 1.08], 0xffffff);
  signAt("BEBIDAS · SÍRVETE", 10.75, 2.62, LAYOUT.drinks.z, 0.9, "#dc2626");
  box(root, [0.72, 0.98, 1.35], [11.15, 0.5, LAYOUT.sauces.z], 0xffffff);
  box(root, [0.55, 0.12, 1.15], [11.12, 1.05, LAYOUT.sauces.z], 0xfde68a);
  [-0.38, 0, 0.38].forEach((dz, i) =>
    cylinder(root, 0.11, 0.34, [11.05, 1.28, LAYOUT.sauces.z + dz], [0xdc2626, 0xfacc15, 0xffffff][i]));
  signAt("SALSAS · SERVILLETAS", 10.7, 1.92, LAYOUT.sauces.z, 0.72, "#b45309");

  // SALA: 11 mesas en retícula con pasillos anchos; una accesible junto a pasillo.
  TABLES.forEach(([x, z], tableIndex) => {
    const capacity = TABLE_CAPACITY[tableIndex];
    const radius = capacity >= 6 ? 0.92 : capacity >= 4 ? 0.74 : 0.56;
    cylinder(root, radius, 0.12, [x, 0.78, z], 0xffffff);
    cylinder(root, 0.09, 0.75, [x, 0.38, z], 0x92400e);
    const chairSpots = capacity >= 6
      ? [[-1.05, 0], [1.05, 0], [-0.55, -1.0], [0.55, -1.0], [-0.55, 1.0], [0.55, 1.0]]
      : capacity >= 4
        ? [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]]
        : [[0, -0.82], [0, 0.82]];
    signAt(`${tableIndex + 1} · ${capacity}`, x, 1.28, z, 0.42, "#ffffff", "#21160a");
    chairSpots.forEach(([dx, dz]) => {
      box(root, [0.52, 0.12, 0.52], [x + dx, 0.48, z + dz], 0xf59e0b);
      const backX = dx === 0 ? x : x + dx + Math.sign(dx) * 0.27;
      const backZ = dz === 0 ? z : z + dz + Math.sign(dz) * 0.27;
      box(root, dx === 0 ? [0.52, 0.68, 0.1] : [0.1, 0.68, 0.52], [backX, 0.86, backZ], 0xb45309);
      if (!quality?.lite) [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([lx, lz]) =>
        cylinder(root, 0.035, 0.46, [x + dx + lx, 0.23, z + dz + lz], 0x92400e));
    });
  });
  signAt("SALA · 11 MESAS", 3.9, 2.65, 0.55, 0.78, "#92400e");

  // WC accesible en esquina de sala; no se cruza con cocina ni colas.
  box(root, [1.7, 2.4, 1.45], [11.0, 1.2, 7.45], 0xe0f2fe);
  box(root, [0.78, 1.8, 0.08], [10.75, 0.92, 6.68], 0x0369a1);
  signAt("WC ♿", 10.85, 2.75, 7.25, 0.78, "#0369a1");
  // Contenedor exterior junto a salida de servicio oeste, lejos de mesas.
  box(root, [1.35, 1.15, 0.95], [LAYOUT.container.x, 0.58, LAYOUT.container.z], 0x166534);
  box(root, [1.45, 0.12, 1.05], [LAYOUT.container.x, 1.22, LAYOUT.container.z], 0x14532d);
  signAt("CONTENEDOR", LAYOUT.container.x, 1.72, LAYOUT.container.z, 0.62, "#166534");
  [[-11.2, 4.9], [11.2, 4.9], [-11.2, -2.6]].forEach(([x, z]) => {
    cylinder(root, 0.34, 0.55, [x, 0.28, z], 0xb45309);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), material(0x22c55e));
    leaves.position.set(x, 1.05, z); leaves.castShadow = !quality?.lite; root.add(leaves);
  });
  return root;
}

export type BurgerDetailActor = {
  allergy: boolean;
  order?: { code: string };
  tasks: { station: DemoStation; label: string; total: number; remaining: number; state: "cola" | "haciendo" | "hecha" }[];
};

export function createBurgerDetail(
  scene: THREE.Scene,
  getActors: () => BurgerDetailActor[],
  getElapsed: () => number,
  pushLog: (detail: string, type?: string) => void,
  stepLabel: (task: BurgerDetailActor["tasks"][number], allergy: boolean) => string,
) {
  // Detalle parrilla/montaje: carne por pedido, humo e ingredientes por capas.
  const pattyPool = Array.from({ length: quality?.lite ? 6 : 8 }, () => {
    const group = new THREE.Group();
    const patty = cylinder(group, 0.24, 0.09, [0, 0, 0], 0xd96c7a); patty.material = quality?.lite ? new THREE.MeshLambertMaterial({ color: 0xd96c7a }) : new THREE.MeshStandardMaterial({ color: 0xd96c7a, roughness: 0.85 });
    const label = textSprite("", 0.34, "#ffffff", "#21160a");
    label.position.set(0, 0.34, 0); group.add(label);
    group.visible = false; scene.add(group);
    return { group, patty, label, code: "" };
  });
  const smokePool = Array.from({ length: quality?.lite ? 12 : 24 }, () => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.32 }),
    );
    mesh.visible = false; scene.add(mesh); return mesh;
  });
  const assemblyDetail = new THREE.Group();
  assemblyDetail.position.set(STATION_X.montaje, 1.34, -4.55);
  scene.add(assemblyDetail);
  const layerDefs: [string, [number, number, number], number][] = [
    ["pan", [0.62, 0.12, 0.62], 0xf2c078],
    ["salsa", [0.54, 0.05, 0.54], 0xffffff],
    ["lechuga", [0.68, 0.06, 0.68], 0x22c55e],
    ["tomate", [0.5, 0.07, 0.5], 0xef4444],
    ["queso", [0.58, 0.05, 0.58], 0xfacc15],
    ["carne", [0.56, 0.14, 0.56], 0x7c3f21],
    ["tapa", [0.62, 0.16, 0.62], 0xf2c078],
  ];
  const assemblyLayers = layerDefs.map(([name, size, color], index) => {
    const mesh = box(assemblyDetail, size, [0, index * 0.11, 0], color);
    mesh.visible = false;
    return { name, mesh };
  });
  const assemblyBoxMesh = box(assemblyDetail, [0.82, 0.34, 0.82], [0.85, 0.05, 0], 0xd6a35c);
  assemblyBoxMesh.visible = false;
  const assemblyLabel = textSprite("", 0.42, "#ffffff", "#21160a");
  assemblyLabel.position.set(0, 1.05, 0); assemblyDetail.add(assemblyLabel);
  let lastAssemblyStep = "";
  const refresh = () => {
    const grillTasks = getActors().flatMap((actor) => actor.tasks
      .filter((task) => task.station === "parrilla" && task.state === "haciendo")
      .map((task) => ({ actor, task })));
    pattyPool.forEach((item, index) => {
      const entry = grillTasks[index];
      item.group.visible = Boolean(entry);
      if (!entry) { item.code = ""; return; }
      const progress = 1 - entry.task.remaining / entry.task.total;
      item.group.position.set(STATION_X.parrilla - 0.65 + (index % 4) * 0.43, 1.43, -6.85 + Math.floor(index / 4) * 0.42);
      (item.patty.material as THREE.MeshLambertMaterial).color.setHex(progress < 0.35 ? 0xd96c7a : progress < 0.7 ? 0xa85b3f : 0x6b3418);
      const code = entry.actor.order?.code ?? "";
      if (item.code !== code) {
        item.code = code;
        setLabel(item.label, code, "#ffffff", "#21160a");
        pushLog(`Parrilla: carne cruda ${code} entra con etiqueta`, "cocina");
      }
    });
    smokePool.forEach((mesh, index) => {
      const pattyIndex = Math.floor(index / 3);
      const entry = grillTasks[pattyIndex];
      mesh.visible = Boolean(entry);
      if (!entry) return;
      const phase = (getElapsed() * 0.45 + index * 0.37) % 1;
      mesh.position.set(
        STATION_X.parrilla - 0.65 + (pattyIndex % 4) * 0.43 + Math.sin(getElapsed() + index) * 0.05,
        1.62 + phase * 0.75,
        -6.85 + Math.floor(pattyIndex / 4) * 0.42,
      );
      mesh.scale.setScalar(0.7 + phase * 1.5);
    });
    const assemblyActor = getActors().find((actor) => actor.tasks.some((task) => task.station === "montaje" && task.state === "haciendo"));
    const assemblyTask = assemblyActor?.tasks.find((task) => task.station === "montaje" && task.state === "haciendo");
    if (!assemblyActor || !assemblyTask) {
      assemblyLayers.forEach((layer) => { layer.mesh.visible = false; });
      assemblyBoxMesh.visible = false; assemblyLabel.visible = false; lastAssemblyStep = "";
      return;
    }
    const progress = 1 - assemblyTask.remaining / assemblyTask.total;
    const salad = /ensalada/i.test(assemblyTask.label);
    const visibleLayers = salad
      ? Math.max(1, Math.ceil(progress * 4))
      : Math.max(1, Math.ceil(progress * 7));
    assemblyLayers.forEach((layer, index) => {
      layer.mesh.visible = salad
        ? index < visibleLayers && ["pan", "lechuga", "tomate", "tapa"].includes(layer.name)
        : index < visibleLayers && !(assemblyActor.allergy && layer.name === "queso");
    });
    assemblyBoxMesh.visible = progress > 0.82;
    assemblyLabel.visible = true;
    const step = stepLabel(assemblyTask, assemblyActor.allergy);
    const labelText = `${assemblyActor.order?.code ?? ""} · ${step}`;
    if (labelText !== lastAssemblyStep) {
      lastAssemblyStep = labelText;
      setLabel(assemblyLabel, labelText, assemblyActor.allergy ? "#7c3aed" : "#ffffff", assemblyActor.allergy ? "#ffffff" : "#21160a");
      pushLog(`Montaje ${assemblyActor.order?.code}: ${step}`, "cocina");
    }
  };
  return refresh;
}

export function createTableProps(scene: THREE.Scene) {
  const tableFood = TABLES.map(([x, z]) => {
    const tray = new THREE.Group(); tray.position.set(x, 0.9, z + 0.3);
    box(tray, [0.78, 0.04, 0.5], [0, 0, 0], 0xb45309);
    const food = new THREE.Group(); tray.add(food);
    // Hamburguesa visible: pan, carne, queso, verdura y pan
    cylinder(food, 0.17, 0.055, [-0.18, 0.055, 0], 0xf59e0b);
    cylinder(food, 0.16, 0.06, [-0.18, 0.11, 0], 0x7c2d12);
    cylinder(food, 0.175, 0.025, [-0.18, 0.15, 0], 0xfacc15);
    cylinder(food, 0.17, 0.035, [-0.18, 0.18, 0], 0x22c55e);
    const bunTop = new THREE.Mesh(new THREE.SphereGeometry(0.17, quality?.lite ? 10 : 18, quality?.lite ? 6 : 10, 0, Math.PI * 2, 0, Math.PI / 2), material(0xf59e0b));
    bunTop.position.set(-0.18, 0.2, 0); bunTop.castShadow = !quality?.lite; food.add(bunTop);
    box(food, [0.2, 0.16, 0.2], [0.12, 0.1, -0.08], 0xdc2626);
    for (let i = 0; i < 6; i++) box(food, [0.035, 0.24, 0.035], [0.06 + (i % 3) * 0.06, 0.24, -0.13 + Math.floor(i / 3) * 0.09], 0xfacc15);
    cylinder(food, 0.085, 0.27, [0.28, 0.15, 0.1], 0xffffff);
    cylinder(food, 0.09, 0.05, [0.28, 0.3, 0.1], 0xdc2626);
    box(food, [0.2, 0.025, 0.16], [0.02, 0.04, 0.17], 0xffffff);
    tray.visible = false; scene.add(tray);
    return { tray, food };
  });
  const tableTrays = tableFood.map((item) => item.tray);
  const tableDirtyProps = TABLES.map(([x, z]) => {
    const dirty = new THREE.Group(); dirty.position.set(x, 0.88, z + 0.18);
    box(dirty, [0.28, 0.03, 0.2], [-0.12, 0, 0], 0xffffff);
    cylinder(dirty, 0.07, 0.2, [0.18, 0.1, 0.05], 0xe5e7eb);
    for (let i = 0; i < 7; i++) cylinder(dirty, 0.025, 0.025, [-0.25 + i * 0.07, 0.02, 0.14 - (i % 3) * 0.07], 0xb45309);
    dirty.visible = false; scene.add(dirty); return dirty;
  });
  return { tableFood, tableDirtyProps };
}

export function createDispenser<ActorType extends { order?: { code: string }; allergy: boolean }>(
  scene: THREE.Scene,
  laneLabels: Record<string, string>,
  laneCapacity: number,
) {
  // Dispensador con carriles entre cocina y pedidos TPV
  const LANE_X: Record<DemoLaneId, number> = { ...LAYOUT_LANE_X };
  const laneQueues: Record<DemoLaneId, { actor: ActorType; box: DemoOrderBox & { state: "cocina" | "carril" | "bandeja" } }[]> = {
    hamburguesas: [], ensalada: [], patatas: [], croquetas: [],
  };
  {
    box(scene, [4.35, 0.16, 1.55], [2.3, 1.02, -4.55], 0x334155);
    box(scene, [4.35, 0.85, 0.14], [2.3, 0.55, -3.82], 0x475569);
    (Object.keys(LANE_X) as DemoLaneId[]).forEach((lane) => {
      const x = LANE_X[lane];
      const rail = box(scene, [0.78, 0.07, 1.45], [x, 1.18, -4.55], 0x94a3b8);
      rail.rotation.x = 0.07;
      [-0.42, 0.42].forEach((dx) => {
        const guide = box(scene, [0.05, 0.34, 1.45], [x + dx, 1.34, -4.55], 0xe2e8f0);
        guide.rotation.x = 0.07;
      });
      for (let i = 0; i < (quality?.lite ? 3 : 6); i++) {
        const roller = cylinder(scene, 0.045, 0.72, [x, 1.24 - i * 0.018, -5.12 + i * 0.24], 0xcbd5e1);
        roller.rotation.z = Math.PI / 2;
      }
      const sign = textSprite(laneLabels[lane].toUpperCase(), 0.58, lane === "hamburguesas" ? "#991b1b" : lane === "ensalada" ? "#166534" : "#ea580c");
      sign.position.set(x, 2.02, -3.82); scene.add(sign);
    });
    const dispenserSign = textSprite("DISPENSADOR · CARRILES", 0.92, "#21160a", "#fbbf24");
    dispenserSign.position.set(2.3, 2.48, -4.55); scene.add(dispenserSign);
  }
  const laneBoxMeshes: Record<DemoLaneId, { group: THREE.Group; label: THREE.Sprite }[]> = {
    hamburguesas: [], ensalada: [], patatas: [], croquetas: [],
  };
  (Object.keys(LANE_X) as DemoLaneId[]).forEach((lane) => {
    for (let i = 0; i < laneCapacity; i++) {
      const group = new THREE.Group();
      const color = lane === "hamburguesas" ? 0xf59e0b : lane === "ensalada" ? 0x86efac : lane === "patatas" ? 0xdc2626 : 0xd6a35c;
      box(group, [0.58, 0.3, 0.44], [0, 0, 0], color);
      box(group, [0.5, 0.2, 0.03], [0, 0.01, 0.24], 0xffffff);
      const label = textSprite("", 0.46, "#ffffff", "#21160a");
      label.position.set(0, 0.42, 0.1); group.add(label);
      group.position.set(LANE_X[lane], 1.42 - i * 0.025, -4.02 - i * 0.22);
      group.visible = false; scene.add(group);
      laneBoxMeshes[lane].push({ group, label });
    }
  });
  const refreshLaneVisuals = () => {
    (Object.keys(LANE_X) as DemoLaneId[]).forEach((lane) => {
      laneBoxMeshes[lane].forEach((mesh, index) => {
        const entry = laneQueues[lane][index];
        mesh.group.visible = Boolean(entry);
        if (entry) {
          const text = `${entry.actor.order!.code} ${entry.box.position}/${entry.box.total}`;
          setLabel(mesh.label, text, entry.actor.allergy ? "#7c3aed" : "#ffffff", entry.actor.allergy ? "#ffffff" : "#21160a");
        }
      });
    });
  };
  return { LANE_X, laneQueues, refreshLaneVisuals };
}
