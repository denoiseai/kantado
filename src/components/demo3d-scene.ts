import * as THREE from "three";
import type { DemoLaneId, DemoOrderBox, DemoStation } from "@/lib/demo3d";

export type Person = ReturnType<typeof makePerson>;
export const COLORS = [0x2563eb, 0xdc2626, 0x16a34a, 0x9333ea, 0xea580c, 0x0891b2, 0xdb2777, 0x65a30d];
export const WAIT_SPOTS = [
  [-2.6, 2.6], [-1.0, 3.3], [0.6, 2.5], [2.2, 3.3],
  [3.5, 1.8], [-3.4, 0.8], [-1.6, 1.1], [1.2, 1.0],
].map(([x, z]) => new THREE.Vector3(x, 0, z));
export const TABLES = [
  [1.2, 0.7], [3.5, 0.7], [5.8, 0.7],
  [1.2, 2.9], [3.5, 2.9], [5.8, 2.9], [7.8, 2.8],
  [1.2, 5.0], [3.5, 5.0], [5.8, 5.0], [7.6, 4.8],
];
export const TABLE_CAPACITY = [2, 4, 4, 4, 6, 4, 2, 2, 4, 6, 2];
export const STATION_X: Record<DemoStation, number> = { parrilla: -6.4, montaje: -3.9, fritos: -0.7 };
export const ASSEMBLY = new THREE.Vector3(1.55, 0, -5.5);
export const PASS_BEHIND = new THREE.Vector3(2.8, 0, -5.05);
export const CAJA_HOME = new THREE.Vector3(6.6, 0, -4.8);
export const PICKUP_SPOTS = [1.9, 2.8, 3.7].map((x) => new THREE.Vector3(x, 0, -2.3));

export function material(color: number, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}
export function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color));
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
export function cylinder(parent: THREE.Object3D, radius: number, height: number, pos: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 18), material(color));
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
export function textSprite(text: string, scale = 1, background = "#21160a", foreground = "#ffffff") {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background; ctx.beginPath(); ctx.roundRect(8, 18, 496, 92, 28); ctx.fill();
  ctx.fillStyle = foreground; ctx.font = "800 50px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(2.2 * scale, 0.55 * scale, 1);
  return sprite;
}
export function setLabel(sprite: THREE.Sprite, text: string, background: string, foreground = "#ffffff") {
  const fresh = textSprite(text, 0.62, background, foreground);
  sprite.material.map?.dispose();
  sprite.material.map = fresh.material.map;
  fresh.material.dispose();
  sprite.material.needsUpdate = true;
  sprite.visible = true;
}

export function makePerson(color: number, staff = false) {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 5, 12), material(color));
  torso.position.y = 1.05; torso.castShadow = true; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), material(0xf2c49b));
  head.position.y = 1.78; head.castShadow = true; body.add(head);
  if (staff) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.16, 20), material(0xf59e0b));
    cap.position.y = 2.0; body.add(cap);
    box(body, [0.42, 0.55, 0.04], [0, 1.02, 0.29], 0xffffff);
  }
  const limb = (x: number, y: number, length: number, limbColor: number) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, length, 4, 8), material(limbColor));
    mesh.position.y = -length / 2; mesh.castShadow = true; pivot.add(mesh); body.add(pivot);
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
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 24), material(0x111827));
    wheel.position.set(x, 0.36, -0.08); wheel.rotation.y = Math.PI / 2; wheel.castShadow = true; wheelchair.add(wheel);
    const small = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 18), material(0x374151));
    small.position.set(x * 0.82, 0.14, 0.34); small.rotation.y = Math.PI / 2; wheelchair.add(small);
  });
  box(wheelchair, [0.5, 0.05, 0.24], [0, 0.14, 0.42], 0x475569);
  wheelchair.visible = false; group.add(wheelchair);
  const label = textSprite("", 0.62, "#ffffff", "#21160a");
  label.position.y = 2.45; label.visible = false; group.add(label);
  return { group, body, leftArm, rightArm, leftLeg, rightLeg, tray, carry, cup, bag, wheelchair, label };
}

export type Monitor = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
export function makeMonitor(scene: THREE.Scene, x: number, width: number): Monitor {
  box(scene, [width + 0.18, 2.28, 0.14], [x, 2.72, -6.2], 0x111827);
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 560;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.545),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  screen.position.set(x, 2.72, -6.11);
  scene.add(screen);
  return { canvas, ctx, texture };
}

export function buildRestaurant(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(19, 0.18, 13), material(0xf3dfbd));
  floor.position.y = -0.09; floor.receiveShadow = true; root.add(floor);
  for (let x = -8; x <= 8; x += 2) box(root, [0.035, 0.012, 12.6], [x, 0.012, 0], 0xe7c99b);
  for (let z = -5; z <= 5; z += 2) box(root, [18.6, 0.012, 0.035], [0, 0.014, z], 0xe7c99b);
  box(root, [19, 4.1, 0.25], [0, 2.05, -6.35], 0xfff3d6);
  box(root, [0.25, 3.4, 13], [-9.35, 1.7, 0], 0xffe4b5);
  const sign = textSprite("KANTADO", 1.25, "#21160a", "#fbbf24");
  sign.position.set(-7.4, 3.55, -6.05); root.add(sign);

  // Cocina: encimera, plancha, freidora, frío, montaje y pase
  box(root, [11.5, 1.05, 1.15], [-1.2, 0.55, -4.55], 0x475569);
  box(root, [11.7, 0.14, 1.3], [-1.2, 1.14, -4.55], 0xe2e8f0);
  box(root, [2.0, 0.16, 0.9], [-6.4, 1.28, -4.55], 0x1f2937);
  for (let i = 0; i < 4; i++) cylinder(root, 0.22, 0.06, [-7.05 + i * 0.45, 1.4, -4.55], 0xf97316);
  box(root, [1.7, 0.65, 0.85], [-0.7, 1.52, -4.65], 0x94a3b8);
  box(root, [1.4, 0.12, 0.62], [-0.7, 1.9, -4.65], 0xfacc15);
  box(root, [2.0, 0.75, 0.8], [0.4, 1.58, -4.8], 0xffffff);
  box(root, [1.75, 0.48, 0.08], [0.4, 1.62, -4.35], 0x7dd3fc);
  box(root, [1.5, 0.1, 0.8], [1.55, 1.24, -4.55], 0xfde68a);
  const grillSign = textSprite("PARRILLA", 0.72, "#991b1b");
  grillSign.position.set(-6.4, 1.98, -4.0); root.add(grillSign);
  const kitchenSign = textSprite("MONTAJE HAMBURGUESAS", 0.82, "#b45309");
  kitchenSign.position.set(-3.9, 1.98, -4.0); root.add(kitchenSign);
  const frySign = textSprite("FRITOS", 0.72, "#ea580c");
  frySign.position.set(-0.7, 1.98, -4.0); root.add(frySign);
  box(root, [1.9, 0.12, 0.8], [-3.9, 1.24, -4.55], 0xfde68a);
  box(root, [3.2, 1.02, 1.05], [2.8, 0.52, -3.55], 0x92400e);
  box(root, [3.35, 0.13, 1.18], [2.8, 1.1, -3.55], 0xfde68a);
  const flowSign = textSprite("PARRILLA → MONTAJE → CARRILES → TPV", 0.72, "#21160a", "#fbbf24");
  flowSign.position.set(-2.4, 2.75, -4.0); root.add(flowSign);
  const fryFlowSign = textSprite("FRITOS → CARRILES", 0.55, "#ea580c");
  fryFlowSign.position.set(0.45, 2.35, -4.0); root.add(fryFlowSign);
  const passSign = textSprite("RECOGIDA", 0.72, "#16a34a");
  passSign.position.set(2.8, 1.72, -3.15); root.add(passSign);

  // TPV / caja
  box(root, [2.5, 1.05, 1.0], [6.6, 0.54, -3.7], 0x78350f);
  box(root, [0.85, 0.62, 0.08], [6.35, 1.48, -3.75], 0x111827);
  box(root, [0.68, 0.45, 0.035], [6.35, 1.48, -3.69], 0x38bdf8);
  box(root, [0.34, 0.48, 0.22], [7.25, 1.3, -3.65], 0x1f2937);
  const tpvSign = textSprite("PEDIDOS TPV", 0.82, "#21160a", "#fbbf24");
  tpvSign.position.set(6.6, 2.25, -4.0); root.add(tpvSign);

  // Quioscos
  [-6.8, -4.9].forEach((x) => {
    box(root, [0.85, 1.75, 0.55], [x, 0.88, 1.1], 0x21160a);
    const screen = box(root, [0.68, 1.05, 0.05], [x, 1.22, 1.4], 0x38bdf8);
    screen.rotation.x = -0.08;
    box(root, [0.52, 0.18, 0.04], [x, 1.55, 1.44], 0xf59e0b);
    box(root, [0.52, 0.13, 0.04], [x, 1.28, 1.44], 0xffffff);
    box(root, [0.52, 0.13, 0.04], [x, 1.05, 1.44], 0xffffff);
  });
  const kioskSign = textSprite("QUIOSCO", 0.8, "#2563eb");
  kioskSign.position.set(-5.85, 2.4, 1.1); root.add(kioskSign);

  // Bebidas autoservicio, fuera de cocina, en la sala
  const drinks = new THREE.Group(); drinks.position.set(8.65, 0, -0.9); root.add(drinks);
  box(drinks, [0.85, 2.05, 2.5], [0, 1.03, 0], 0xdc2626);
  box(drinks, [0.1, 1.25, 2.25], [-0.46, 1.28, 0], 0x7f1d1d);
  [-0.78, -0.26, 0.26, 0.78].forEach((z, i) => {
    box(drinks, [0.16, 0.42, 0.34], [-0.52, 1.55, z], [0x2563eb, 0xf59e0b, 0x16a34a, 0x9333ea][i]);
    cylinder(drinks, 0.035, 0.22, [-0.58, 1.28, z], 0xe2e8f0);
    box(drinks, [0.34, 0.06, 0.4], [-0.55, 0.92, z], 0x334155);
  });
  for (let i = 0; i < 5; i++) cylinder(drinks, 0.09, 0.24, [-0.45, 0.72 + i * 0.03, 1.05], 0xffffff);
  const drinkSign = textSprite("BEBIDAS · SÍRVETE", 0.95, "#dc2626");
  drinkSign.position.set(8.25, 2.55, -0.9); root.add(drinkSign);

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
    const tableSign = textSprite(`${tableIndex + 1} · ${capacity}`, 0.42, "#ffffff", "#21160a");
    tableSign.position.set(x, 1.28, z); root.add(tableSign);
    chairSpots.forEach(([dx, dz]) => {
      box(root, [0.52, 0.12, 0.52], [x + dx, 0.48, z + dz], 0xf59e0b);
      const backX = dx === 0 ? x : x + dx + Math.sign(dx) * 0.27;
      const backZ = dz === 0 ? z : z + dz + Math.sign(dz) * 0.27;
      box(root, dx === 0 ? [0.52, 0.68, 0.1] : [0.1, 0.68, 0.52], [backX, 0.86, backZ], 0xb45309);
      [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([lx, lz]) =>
        cylinder(root, 0.035, 0.46, [x + dx + lx, 0.23, z + dz + lz], 0x92400e));
    });
  });

  // Cocina abierta a sala; almacén y cámara al fondo final, proveedor por detrás.
  const openKitchenSign = textSprite("COCINA ABIERTA", 0.9, "#991b1b", "#ffffff");
  openKitchenSign.position.set(-3.4, 3.15, -4.0); root.add(openKitchenSign);
  box(root, [8.6, 0.08, 0.08], [-2.7, 1.72, -3.92], 0x7dd3fc); // cristal bajo, se ve cocinar
  box(root, [1.15, 2.25, 1.0], [-8.65, 1.13, -5.7], 0xdbeafe);
  box(root, [0.9, 1.7, 0.08], [-8.65, 1.15, -5.16], 0x7dd3fc);
  const fridgeSign = textSprite("CÁMARA 3°C", 0.66, "#0369a1");
  fridgeSign.position.set(-8.6, 2.55, -5.55); root.add(fridgeSign);
  box(root, [1.15, 2.25, 1.0], [-7.35, 1.13, -5.7], 0xe0f2fe);
  box(root, [0.9, 1.7, 0.08], [-7.35, 1.15, -5.16], 0x38bdf8);
  const freezerSign = textSprite("CONGELADOR -18°C", 0.72, "#075985");
  freezerSign.position.set(-7.3, 2.55, -5.55); root.add(freezerSign);
  for (let shelf = 0; shelf < 3; shelf++) {
    box(root, [0.72, 0.08, 1.65], [-8.72, 0.55 + shelf * 0.62, -4.15], 0x92400e);
    for (let i = 0; i < 3; i++) box(root, [0.48, 0.42, 0.42], [-8.72, 0.82 + shelf * 0.62, -4.7 + i * 0.55], [0xd6a35c, 0xfacc15, 0x86efac][(shelf + i) % 3]);
  }
  const storeSign = textSprite("ALMACÉN FONDO", 0.78, "#92400e");
  storeSign.position.set(-8.45, 2.55, -4.15); root.add(storeSign);
  box(root, [0.12, 2.2, 1.05], [-9.28, 1.1, -5.85], 0x475569);
  const serviceSign = textSprite("PROVEEDOR · DETRÁS", 0.62, "#475569");
  serviceSign.position.set(-8.7, 2.45, -5.85); root.add(serviceSign);

  // Salsas, servilletas e hielo junto a bebidas
  box(root, [1.25, 0.95, 0.62], [7.55, 0.48, 0.75], 0xffffff);
  box(root, [1.05, 0.12, 0.45], [7.55, 1.02, 0.75], 0xfde68a);
  [-0.35, 0, 0.35].forEach((dx, i) => cylinder(root, 0.11, 0.34, [7.55 + dx, 1.25, 0.75], [0xdc2626, 0xfacc15, 0xffffff][i]));
  const sauceSign = textSprite("SALSAS · SERVILLETAS", 0.78, "#b45309");
  sauceSign.position.set(7.55, 1.85, 0.75); root.add(sauceSign);

  // Recogida online / rider y ventana de entrega
  box(root, [1.35, 1.55, 0.55], [4.95, 0.78, -3.55], 0x14532d);
  box(root, [1.1, 0.12, 0.42], [4.95, 1.25, -3.25], 0xbbf7d0);
  box(root, [1.1, 0.12, 0.42], [4.95, 0.82, -3.25], 0xbbf7d0);
  const onlineSign = textSprite("ONLINE · RIDER", 0.78, "#14532d");
  onlineSign.position.set(4.95, 2.0, -3.45); root.add(onlineSign);

  // Baños accesibles y rincón de descanso del personal
  box(root, [1.55, 2.35, 1.25], [8.55, 1.18, 5.15], 0xe0f2fe);
  box(root, [0.72, 1.75, 0.08], [8.35, 0.9, 4.5], 0x0369a1);
  const wcSign = textSprite("WC ♿", 0.78, "#0369a1");
  wcSign.position.set(8.45, 2.65, 5.0); root.add(wcSign);
  box(root, [1.35, 0.12, 0.72], [-8.45, 0.72, 2.9], 0xffffff);
  box(root, [0.48, 0.48, 0.48], [-8.75, 0.25, 3.65], 0xf59e0b);
  box(root, [0.48, 0.48, 0.48], [-8.05, 0.25, 3.65], 0xf59e0b);
  const breakSign = textSprite("DESCANSO", 0.66, "#475569");
  breakSign.position.set(-8.45, 1.55, 2.9); root.add(breakSign);
  // Contenedor exterior para vaciar cubos
  box(root, [1.35, 1.15, 0.9], [-8.45, 0.58, 5.65], 0x166534);
  box(root, [1.45, 0.12, 1.0], [-8.45, 1.22, 5.65], 0x14532d);
  const containerSign = textSprite("CONTENEDOR", 0.66, "#166534");
  containerSign.position.set(-8.45, 1.7, 5.65); root.add(containerSign);

  box(root, [3.2, 0.08, 0.7], [-6.2, 0.05, 6.05], 0x16a34a);
  const entry = textSprite("ENTRADA", 0.8, "#16a34a");
  entry.position.set(-6.2, 1.0, 6.15); root.add(entry);
  [[-8.5, 5.4], [8.5, 5.4], [-8.5, -5.5]].forEach(([x, z]) => {
    cylinder(root, 0.34, 0.55, [x, 0.28, z], 0xb45309);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), material(0x22c55e));
    leaves.position.set(x, 1.05, z); leaves.castShadow = true; root.add(leaves);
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
  const pattyPool = Array.from({ length: 8 }, () => {
    const group = new THREE.Group();
    const patty = cylinder(group, 0.24, 0.09, [0, 0, 0], 0xd96c7a);
    const label = textSprite("", 0.34, "#ffffff", "#21160a");
    label.position.set(0, 0.34, 0); group.add(label);
    group.visible = false; scene.add(group);
    return { group, patty, label, code: "" };
  });
  const smokePool = Array.from({ length: 24 }, () => {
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
      item.group.position.set(STATION_X.parrilla - 0.65 + (index % 4) * 0.43, 1.43, -4.55 + Math.floor(index / 4) * 0.42 - 0.2);
      (item.patty.material as THREE.MeshStandardMaterial).color.setHex(progress < 0.35 ? 0xd96c7a : progress < 0.7 ? 0xa85b3f : 0x6b3418);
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
        -4.55 + Math.floor(pattyIndex / 4) * 0.42 - 0.2,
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
    const bunTop = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), material(0xf59e0b));
    bunTop.position.set(-0.18, 0.2, 0); bunTop.castShadow = true; food.add(bunTop);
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
  const LANE_X: Record<DemoLaneId, number> = { hamburguesas: 0.85, ensalada: 1.85, patatas: 2.85, croquetas: 3.85 };
  const laneQueues: Record<DemoLaneId, { actor: ActorType; box: DemoOrderBox & { state: "cocina" | "carril" | "bandeja" } }[]> = {
    hamburguesas: [], ensalada: [], patatas: [], croquetas: [],
  };
  {
    box(scene, [4.35, 0.16, 2.15], [2.35, 1.02, -4.35], 0x334155);
    box(scene, [4.35, 0.85, 0.14], [2.35, 0.55, -3.35], 0x475569);
    (Object.keys(LANE_X) as DemoLaneId[]).forEach((lane) => {
      const x = LANE_X[lane];
      const rail = box(scene, [0.78, 0.07, 1.95], [x, 1.18, -4.35], 0x94a3b8);
      rail.rotation.x = 0.07;
      [-0.42, 0.42].forEach((dx) => {
        const guide = box(scene, [0.05, 0.34, 1.95], [x + dx, 1.34, -4.35], 0xe2e8f0);
        guide.rotation.x = 0.07;
      });
      for (let i = 0; i < 6; i++) {
        const roller = cylinder(scene, 0.045, 0.72, [x, 1.24 - i * 0.018, -5.15 + i * 0.32], 0xcbd5e1);
        roller.rotation.z = Math.PI / 2;
      }
      const sign = textSprite(laneLabels[lane].toUpperCase(), 0.58, lane === "hamburguesas" ? "#991b1b" : lane === "ensalada" ? "#166534" : "#ea580c");
      sign.position.set(x, 2.02, -3.55); scene.add(sign);
    });
    const dispenserSign = textSprite("DISPENSADOR · CARRILES", 0.92, "#21160a", "#fbbf24");
    dispenserSign.position.set(2.35, 2.48, -4.35); scene.add(dispenserSign);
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
      group.position.set(LANE_X[lane], 1.42 - i * 0.025, -3.72 - i * 0.34);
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
