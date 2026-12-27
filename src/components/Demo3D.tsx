"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ASSEMBLY_SECONDS, BIN_LABELS, DRINK_FILL_SECONDS, LANE_CAPACITY, LANE_LABELS,
  addKitchenWaste, addTrayWaste, boxLabelText, consumeSupplies, createDemoBins,
  createDemoSupplies, createGroupOrder, createOrderBoxes, emptyBin,
  formatClock, formatEuro, fullestBin, lowSupplies, missingSupplies, orderStatusLabel,
  receiveSupplierDelivery, restockSupply, stationLabel, supplyById, taskConsumption,
  warehouseLow, type DemoBinId, type DemoBins, type DemoLaneId, type DemoOrder,
  type DemoOrderBox, type DemoStation,
  type DemoSupply, type DemoSupplyId,
} from "@/lib/demo3d";

type CameraMode = "auto" | "general" | "quiosco" | "cocina" | "recogida";
type OrderStatus = "pidiendo" | "recibido" | "cocinando" | "montando" | "listo" | "entregado";
type TaskState = "cola" | "haciendo" | "hecha";
type KitchenTask = { station: DemoStation; label: string; total: number; remaining: number; state: TaskState };
type PanelOrder = {
  code: string; detail: string; totalCents: number; status: OrderStatus; progress: number;
  remaining: number; tasks: { station: DemoStation; label: string; remaining: number; state: TaskState }[];
  boxes: string[];
};
type PanelState = {
  salesCents: number; served: number; active: number; averageSeconds: number;
  orders: PanelOrder[]; readyCodes: string[]; event: string; cashier: string; tablesFree: number; tablesTotal: number;
  stations: { station: DemoStation; queued: number; working: string }[];
  supplies: { id: DemoSupplyId; label: string; station: number; warehouse: number; low: boolean }[];
  bins: DemoBins; tablesDirty: number; wasteKg: number; cleaner: string;
  temps: string; oilQuality: number; cashCents: number; cardCents: number; incident: string;
  lanes: { id: DemoLaneId; label: string; count: number; capacity: number }[];
};

type Person = ReturnType<typeof makePerson>;
type Companion = Person & { path: THREE.Vector3[]; seatIndex: number; child: boolean; bathroomTimer: number };
type Actor = Person & {
  id: number;
  channel: "quiosco" | "caja" | "online";
  partySize: number;
  companions: Companion[];
  allergy: boolean;
  accessible: boolean;
  payment: "tarjeta" | "efectivo" | "online";
  tableIndex?: number;
  waitingSeated: boolean;
  phase: "entra" | "cola" | "pide" | "bebidas" | "espera" | "recoge" | "come" | "sale";
  path: THREE.Vector3[];
  timer: number;
  bornAt: number;
  order?: DemoOrder;
  boxes: (DemoOrderBox & { state: "cocina" | "carril" | "bandeja" })[];
  tasks: KitchenTask[];
  status: OrderStatus;
  assemblyRemaining: number;
  waitSpot: THREE.Vector3;
  eatAtTable: boolean;
  seat?: THREE.Vector3;
  deliveredAt?: number;
  routeKey?: string;
};

type Worker = Person & {
  role: DemoStation | "caja" | "sala";
  name: string;
  home: THREE.Vector3;
  path: THREE.Vector3[];
  state: string;
  timer: number;
  actor?: Actor;
  task?: KitchenTask;
  idleTimer: number;
  idleFlip: boolean;
  supplyId?: DemoSupplyId;
  binId?: DemoBinId;
  tableIndex?: number;
  job?: string;
  breakAt: number;
  assemblyTaken: number;
};

const COLORS = [0x2563eb, 0xdc2626, 0x16a34a, 0x9333ea, 0xea580c, 0x0891b2, 0xdb2777, 0x65a30d];
const WAIT_SPOTS = [
  [-2.6, 2.6], [-1.0, 3.3], [0.6, 2.5], [2.2, 3.3],
  [3.5, 1.8], [-3.4, 0.8], [-1.6, 1.1], [1.2, 1.0],
].map(([x, z]) => new THREE.Vector3(x, 0, z));
const TABLES = [[4.7, 1.1], [7.0, 1.0], [4.8, 3.8], [7.1, 3.8]];
const STATION_X: Record<DemoStation, number> = { parrilla: -5.6, montaje: -3.4, fritos: -1.2 };
const ASSEMBLY = new THREE.Vector3(1.55, 0, -5.5);
const PASS_BEHIND = new THREE.Vector3(2.8, 0, -5.05);
const CAJA_HOME = new THREE.Vector3(6.6, 0, -4.8);
const PICKUP_SPOTS = [1.9, 2.8, 3.7].map((x) => new THREE.Vector3(x, 0, -2.3));

function material(color: number, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}
function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color));
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function cylinder(parent: THREE.Object3D, radius: number, height: number, pos: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 18), material(color));
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function textSprite(text: string, scale = 1, background = "#21160a", foreground = "#ffffff") {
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
function setLabel(sprite: THREE.Sprite, text: string, background: string, foreground = "#ffffff") {
  const fresh = textSprite(text, 0.62, background, foreground);
  sprite.material.map?.dispose();
  sprite.material.map = fresh.material.map;
  fresh.material.dispose();
  sprite.material.needsUpdate = true;
  sprite.visible = true;
}

function makePerson(color: number, staff = false) {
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
  box(tray, [0.72, 0.05, 0.48], [0, 0, 0], 0xb45309);
  cylinder(tray, 0.16, 0.14, [-0.16, 0.1, 0], 0xfacc15);
  cylinder(tray, 0.1, 0.28, [0.2, 0.16, 0], 0xdc2626);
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

type Monitor = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
function makeMonitor(scene: THREE.Scene, x: number, width: number): Monitor {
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

function buildRestaurant(scene: THREE.Scene) {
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
  box(root, [2.0, 0.16, 0.9], [-5.6, 1.28, -4.55], 0x1f2937);
  for (let i = 0; i < 4; i++) cylinder(root, 0.22, 0.06, [-6.25 + i * 0.45, 1.4, -4.55], 0xf97316);
  box(root, [1.7, 0.65, 0.85], [-1.2, 1.52, -4.65], 0x94a3b8);
  box(root, [1.4, 0.12, 0.62], [-1.2, 1.9, -4.65], 0xfacc15);
  box(root, [2.0, 0.75, 0.8], [0.4, 1.58, -4.8], 0xffffff);
  box(root, [1.75, 0.48, 0.08], [0.4, 1.62, -4.35], 0x7dd3fc);
  box(root, [1.5, 0.1, 0.8], [1.55, 1.24, -4.55], 0xfde68a);
  const grillSign = textSprite("PARRILLA", 0.72, "#991b1b");
  grillSign.position.set(-5.6, 1.98, -4.0); root.add(grillSign);
  const kitchenSign = textSprite("MONTAJE HAMBURGUESAS", 0.82, "#b45309");
  kitchenSign.position.set(-3.4, 1.98, -4.0); root.add(kitchenSign);
  const frySign = textSprite("FRITOS", 0.72, "#ea580c");
  frySign.position.set(-1.2, 1.98, -4.0); root.add(frySign);
  box(root, [1.7, 0.12, 0.8], [-3.4, 1.24, -4.55], 0xfde68a);
  box(root, [3.2, 1.02, 1.05], [2.8, 0.52, -3.55], 0x92400e);
  box(root, [3.35, 0.13, 1.18], [2.8, 1.1, -3.55], 0xfde68a);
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

  TABLES.forEach(([x, z]) => {
    cylinder(root, 0.72, 0.12, [x, 0.78, z], 0xffffff);
    cylinder(root, 0.09, 0.75, [x, 0.38, z], 0x92400e);
    [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]].forEach(([dx, dz]) => {
      box(root, [0.52, 0.12, 0.52], [x + dx, 0.48, z + dz], 0xf59e0b);
      const backX = dx === 0 ? x : x + dx + Math.sign(dx) * 0.27;
      const backZ = dz === 0 ? z : z + dz + Math.sign(dz) * 0.27;
      box(root, dx === 0 ? [0.52, 0.68, 0.1] : [0.1, 0.68, 0.52], [backX, 0.86, backZ], 0xb45309);
      [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([lx, lz]) =>
        cylinder(root, 0.035, 0.46, [x + dx + lx, 0.23, z + dz + lz], 0x92400e));
    });
  });

  // Almacén, nevera y congelador a la izquierda de cocina
  box(root, [1.15, 2.25, 1.15], [-8.65, 1.13, -5.45], 0xdbeafe);
  box(root, [0.08, 1.7, 0.9], [-8.03, 1.15, -5.45], 0x7dd3fc);
  const fridgeSign = textSprite("NEVERA 3°C", 0.66, "#0369a1");
  fridgeSign.position.set(-8.55, 2.55, -5.45); root.add(fridgeSign);
  box(root, [1.15, 2.25, 1.15], [-8.65, 1.13, -4.05], 0xe0f2fe);
  box(root, [0.08, 1.7, 0.9], [-8.03, 1.15, -4.05], 0x38bdf8);
  const freezerSign = textSprite("CONGELADOR -18°C", 0.72, "#075985");
  freezerSign.position.set(-8.45, 2.55, -4.05); root.add(freezerSign);
  for (let shelf = 0; shelf < 3; shelf++) {
    box(root, [0.72, 0.08, 1.65], [-8.72, 0.55 + shelf * 0.62, -2.45], 0x92400e);
    for (let i = 0; i < 3; i++) box(root, [0.48, 0.42, 0.42], [-8.72, 0.82 + shelf * 0.62, -3.0 + i * 0.55], [0xd6a35c, 0xfacc15, 0x86efac][(shelf + i) % 3]);
  }
  const storeSign = textSprite("ALMACÉN", 0.78, "#92400e");
  storeSign.position.set(-8.45, 2.55, -2.45); root.add(storeSign);
  box(root, [0.12, 2.2, 1.05], [-9.28, 1.1, -1.15], 0x475569);
  const serviceSign = textSprite("PROVEEDOR", 0.62, "#475569");
  serviceSign.position.set(-8.75, 2.45, -1.15); root.add(serviceSign);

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

export default function Demo3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(10);
  const [cameraMode, setCameraMode] = useState<CameraMode>("auto");
  const [panel, setPanel] = useState<PanelState>({
    salesCents: 0, served: 0, active: 0, averageSeconds: 0, orders: [], readyCodes: [],
    event: "Equipo fichado en sus estaciones · abriendo", cashier: "En pedidos TPV", tablesFree: TABLES.length, tablesTotal: TABLES.length,
    stations: (["parrilla", "montaje", "fritos"] as DemoStation[]).map((station) => ({ station, queued: 0, working: "Libre" })),
    supplies: createDemoSupplies().map((supply) => ({ id: supply.id, label: supply.label, station: supply.station, warehouse: supply.warehouse, low: false })),
    bins: createDemoBins(), tablesDirty: 0, wasteKg: 0, cleaner: "En sala",
    temps: "Nevera 3°C · Congelador -18°C · APPCC al día", oilQuality: 100, cashCents: 0, cardCents: 0, incident: "Sin incidencias",
    lanes: (Object.keys(LANE_LABELS) as DemoLaneId[]).map((id) => ({ id, label: LANE_LABELS[id], count: 0, capacity: LANE_CAPACITY })),
  });
  const controlsRef = useRef({ paused, speed, cameraMode, spawn: () => {} });
  controlsRef.current.paused = paused;
  controlsRef.current.speed = speed;
  controlsRef.current.cameraMode = cameraMode;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbfe3ff);
    scene.fog = new THREE.Fog(0xbfe3ff, 26, 44);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    camera.position.set(13, 11, 15);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a45, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 3.2);
    sun.position.set(8, 14, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
    scene.add(sun);
    buildRestaurant(scene);
    const kitchenMonitor = makeMonitor(scene, -3.4, 4.9);
    const pickupMonitor = makeMonitor(scene, 3.15, 4.1);

    // Cubos de basura/reciclaje y mueble de bandejas junto a las mesas
    const binDefs: { id: DemoBinId; x: number; color: number; sign: string }[] = [
      { id: "organico", x: -0.85, color: 0x92400e, sign: "ORGÁNICO" },
      { id: "envases", x: 0.05, color: 0xfacc15, sign: "ENVASES" },
      { id: "papel", x: 0.95, color: 0x2563eb, sign: "PAPEL" },
    ];
    const binLevels = {} as Record<DemoBinId, THREE.Mesh>;
    for (const def of binDefs) {
      box(scene, [0.72, 1.08, 0.62], [def.x, 0.54, 5.85], def.color);
      box(scene, [0.56, 0.1, 0.46], [def.x, 1.13, 5.85], 0x111827);
      const level = box(scene, [0.58, 0.9, 0.05], [def.x, 0.5, 5.52], 0x1f2937);
      level.scale.y = 0.12;
      binLevels[def.id] = level;
      const sign = textSprite(def.sign, 0.58, def.id === "envases" ? "#a16207" : def.id === "papel" ? "#1d4ed8" : "#92400e");
      sign.position.set(def.x, 1.62, 5.85); scene.add(sign);
    }
    box(scene, [0.85, 1.12, 0.65], [1.95, 0.56, 5.85], 0x475569);
    const trayStack: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const tray = box(scene, [0.66, 0.045, 0.46], [1.95, 0.28 + i * 0.09, 5.85], 0xb45309);
      tray.visible = i < 2; trayStack.push(tray);
    }
    const trashSign = textSprite("BANDEJAS", 0.62, "#475569");
    trashSign.position.set(1.95, 1.62, 5.85); scene.add(trashSign);
    // Cajas del proveedor en almacén y cajones de ingredientes en estaciones
    const warehouseBoxes = Array.from({ length: 10 }, (_, i) => {
      const crate = box(scene, [0.52, 0.42, 0.52], [-7.65 + (i % 2) * 0.62, 0.24 + Math.floor(i / 2) * 0.46, -1.55], [0xd6a35c, 0x86efac, 0xfacc15][i % 3]);
      crate.visible = i < 7; return crate;
    });
    const stationCrates = (["parrilla", "montaje", "fritos"] as DemoStation[]).map((station) => {
      const crate = box(scene, [0.58, 0.42, 0.48], [STATION_X[station] + 0.78, 1.42, -4.95], 0xd6a35c);
      return { station, crate };
    });
    const drinkCrates = [0, 1, 2].map((i) => box(scene, [0.45, 0.38, 0.45], [8.15, 0.22 + i * 0.42, 0.15], 0x93c5fd));
    // Derrame e incidencia de sala
    const spill = new THREE.Group(); spill.position.set(2.6, 0.03, 2.2); spill.visible = false; scene.add(spill);
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), material(0x38bdf8));
    puddle.rotation.x = -Math.PI / 2; spill.add(puddle);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 18), material(0xf97316));
    cone.position.set(0.55, 0.32, 0.2); cone.castShadow = true; spill.add(cone);
    const spillSign = textSprite("DERRAME", 0.55, "#ea580c");
    spillSign.position.set(0, 1.0, 0); spill.add(spillSign);
    const kioskJamSign = textSprite("QUIOSCO AVERIADO", 0.72, "#dc2626");
    kioskJamSign.position.set(-6.8, 2.25, 1.1); kioskJamSign.visible = false; scene.add(kioskJamSign);

    const passTrays = Array.from({ length: 5 }, (_, i) => {
      const tray = new THREE.Group();
      tray.position.set(1.75 + i * 0.55, 1.22, -3.55);
      box(tray, [0.48, 0.04, 0.36], [0, 0, 0], 0xb45309);
      cylinder(tray, 0.13, 0.12, [-0.1, 0.08, 0], 0xfacc15);
      tray.visible = false; scene.add(tray); return tray;
    });

    // Dispensador con carriles entre cocina y pedidos TPV
    const LANE_X: Record<DemoLaneId, number> = { hamburguesas: 0.85, ensalada: 1.85, patatas: 2.85, croquetas: 3.85 };
    const laneQueues: Record<DemoLaneId, { actor: Actor; box: Actor["boxes"][number] }[]> = {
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
        const sign = textSprite(LANE_LABELS[lane].toUpperCase(), 0.58, lane === "hamburguesas" ? "#991b1b" : lane === "ensalada" ? "#166534" : "#ea580c");
        sign.position.set(x, 2.02, -3.55); scene.add(sign);
      });
      const dispenserSign = textSprite("DISPENSADOR · CARRILES", 0.92, "#21160a", "#fbbf24");
      dispenserSign.position.set(2.35, 2.48, -4.35); scene.add(dispenserSign);
    }
    const laneBoxMeshes: Record<DemoLaneId, { group: THREE.Group; label: THREE.Sprite }[]> = {
      hamburguesas: [], ensalada: [], patatas: [], croquetas: [],
    };
    (Object.keys(LANE_X) as DemoLaneId[]).forEach((lane) => {
      for (let i = 0; i < LANE_CAPACITY; i++) {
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

    const workerDefs: { role: Worker["role"]; name: string; home: THREE.Vector3; color: number }[] = [
      { role: "parrilla", name: "Parrilla", home: new THREE.Vector3(STATION_X.parrilla, 0, -5.5), color: 0x991b1b },
      { role: "montaje", name: "Montaje hamburguesas", home: new THREE.Vector3(STATION_X.montaje, 0, -5.5), color: 0xdc2626 },
      { role: "fritos", name: "Fritos", home: new THREE.Vector3(STATION_X.fritos, 0, -5.5), color: 0xea580c },
      { role: "caja", name: "Pedidos TPV", home: CAJA_HOME.clone(), color: 0x2563eb },
      { role: "sala", name: "Sala · limpieza", home: new THREE.Vector3(2.9, 0, 4.65), color: 0x16a34a },
    ];
    const workers: Worker[] = workerDefs.map((def) => {
      const person = makePerson(def.color, true);
      person.group.position.copy(def.home);
      setLabel(person.label, def.name, "#ffffff", "#21160a");
      scene.add(person.group);
      return { ...person, ...def, path: [], state: def.role === "caja" ? "caja" : "libre", timer: 0, idleTimer: 20 + Math.random() * 30, idleFlip: false, breakAt: 1500 + Math.random() * 1800, assemblyTaken: 0 };
    });
    const cashier = workers[3];
    const cleaner = workers[4];

    let sequence = 0;
    let salesCents = 0;
    let served = 0;
    let waitTotal = 0;
    let event = "Equipo fichado: TPV, parrilla, montaje, fritos y sala · abriendo";
    const supplies = createDemoSupplies();
    const bins = createDemoBins();
    let wasteKg = 0;
    let trayCount = 2;
    let oilQuality = 100;
    let cashCents = 0;
    let cardCents = 0;
    let incident = "Sin incidencias";
    let temps = "Nevera 3°C · Congelador -18°C · APPCC al día";
    let appccTimer = 420;
    let bathroomTimer = 720;
    let spillTimer = 900 + Math.random() * 700;
    let kioskJamTimer = 1200 + Math.random() * 900;
    let kioskJamUntil = 0;
    let supplierTimer = 1500;
    let expiryTimer = 1100;
    let onlineTimer = 260 + Math.random() * 240;
    let arqueoTimer = 900;
    let rotationTimer = 1800;
    let elapsed = 0;
    let spawnTimer = 35; // primero el equipo en su estación, luego la clientela
    let panelTimer = 0;
    let monitorTimer = 0;
    const actors: Actor[] = [];
    const tableTakenBy = new Map<number, number>(); // mesa -> cliente/grupo
    const tableDirty = new Set<number>();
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
    // Proveedor que entra por la puerta de servicio con cajas
    const supplier = makePerson(0x475569, true);
    supplier.group.position.set(-9.7, 0, -1.15);
    supplier.carry.visible = true; supplier.carry.scale.set(1.35, 2.4, 1.2);
    setLabel(supplier.label, "Proveedor", "#475569");
    supplier.group.visible = false; scene.add(supplier.group);
    let supplierState: "fuera" | "entra" | "deja" | "sale" = "fuera";
    let supplierPath: THREE.Vector3[] = [];
    let supplierTimerState = 0;

    const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    const setPath = (mover: { path: THREE.Vector3[] }, points: THREE.Vector3[]) => { mover.path = points.map((p) => p.clone()); };
    const atPathEnd = (mover: { group: THREE.Group; path: THREE.Vector3[] }) => mover.path.length === 0;

    const spawnCustomer = (online = false) => {
      if (actors.filter((a) => a.phase !== "sale").length >= 10) return;
      sequence += 1;
      const partySize = online ? 1 : Math.random() < 0.42 ? 1 : Math.random() < 0.55 ? 2 : Math.random() < 0.72 ? 3 : 4;
      const wheelchair = !online && Math.random() < 0.08;
      const person = makePerson(COLORS[(sequence - 1) % COLORS.length]);
      person.group.position.set(online ? 9.4 : -6.2 + (Math.random() - 0.5) * 0.8, 0, online ? -2.3 : 6.5);
      if (wheelchair) person.wheelchair.visible = true;
      if (online) {
        person.bag.visible = false;
        setLabel(person.label, "Rider", "#14532d");
        person.group.rotation.y = -Math.PI / 2;
      }
      scene.add(person.group);
      const companions: Companion[] = [];
      for (let i = 1; i < partySize; i++) {
        const child = partySize >= 3 && i >= 2;
        const mate = makePerson(COLORS[(sequence + i) % COLORS.length]);
        mate.group.position.set(person.group.position.x + i * 0.55, 0, person.group.position.z + 0.45);
        if (child) mate.group.scale.setScalar(0.72);
        scene.add(mate.group);
        companions.push({ ...mate, path: [], seatIndex: i, child, bathroomTimer: 0 });
      }
      const actor: Actor = {
        id: sequence, ...person,
        channel: online ? "online" : Math.random() < 0.28 ? "caja" : "quiosco",
        partySize, companions,
        allergy: Math.random() < 0.14,
        accessible: wheelchair,
        payment: online ? "online" : Math.random() < 0.32 ? "efectivo" : "tarjeta",
        waitingSeated: false,
        phase: online ? "recoge" : "entra", path: [], timer: 0, bornAt: elapsed,
        boxes: [], tasks: [], status: "pidiendo", assemblyRemaining: ASSEMBLY_SECONDS,
        waitSpot: WAIT_SPOTS[(sequence - 1) % WAIT_SPOTS.length].clone(),
        eatAtTable: !online && Math.random() < 0.88,
      };
      actors.push(actor);
      if (online) {
        setPath(actor, [v(4.35, -2.3)]);
        placeOrder(actor);
        event = `Pedido online ${actor.order?.code}: el rider espera en recogida`;
      } else {
        event = partySize > 1
          ? `Ha entrado un grupo de ${partySize}${wheelchair ? " · mesa accesible" : ""}`
          : "Ha entrado un cliente";
      }
    };
    controlsRef.current.spawn = () => spawnCustomer(false);
    // Sin clientes al cargar: los 5 empleados ya están fichados en TPV, parrilla, montaje, fritos y sala.

    const resize = () => {
      const width = mount.clientWidth || 1; const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize); observer.observe(mount);

    let dragging = false; let lastX = 0; let lastY = 0;
    let yaw = 0.72; let pitch = 0.72; let distance = 23;
    const pointerDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); };
    const pointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.004, 0.28, 1.25);
      lastX = e.clientX; lastY = e.clientY;
      controlsRef.current.cameraMode = "general"; setCameraMode("general");
    };
    const pointerUp = () => { dragging = false; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); distance = THREE.MathUtils.clamp(distance + e.deltaY * 0.018, 12, 32); };
    renderer.domElement.addEventListener("pointerdown", pointerDown);
    renderer.domElement.addEventListener("pointermove", pointerMove);
    renderer.domElement.addEventListener("pointerup", pointerUp);
    renderer.domElement.addEventListener("wheel", wheel, { passive: false });

    const animatePerson = (person: Person, moving: boolean, working: boolean, time: number, offset: number, seated = false) => {
      const swing = moving ? Math.sin(time * 0.9 + offset) * 0.62 : working ? Math.sin(time * 0.7 + offset) * 0.45 : Math.sin(time * 0.2 + offset) * 0.06;
      person.leftLeg.rotation.x = seated ? -1.42 : moving ? swing : 0;
      person.rightLeg.rotation.x = seated ? -1.42 : moving ? -swing : 0;
      const holding = person.tray.visible || person.carry.visible || person.bag.visible;
      person.leftArm.rotation.x = seated ? -0.82 + Math.sin(time * 0.5 + offset) * 0.28 : holding ? -1.12 : person.cup.visible ? -0.55 : -swing * 0.75;
      person.rightArm.rotation.x = seated ? -1.02 + Math.sin(time * 0.65 + offset) * 0.38 : holding ? -1.12 : working ? -0.95 + swing : person.cup.visible ? -0.8 : swing * 0.75;
      person.leftArm.rotation.z = seated ? 0.18 : 0;
      person.rightArm.rotation.z = seated ? -0.18 : 0;
      // Sentado de verdad: culo en la silla (asiento a 0,48 m), piernas dobladas y brazos a la bandeja.
      person.body.position.y = seated ? (person.wheelchair.visible ? -0.46 : -0.54) : moving ? Math.abs(Math.sin(time * 0.9 + offset)) * 0.07 : Math.sin(time * 0.22 + offset) * 0.025;
    };

    // Mover siguiendo ruta, sin atravesar muebles: las rutas van por pasillos.
    const followPath = (mover: Person & { path: THREE.Vector3[] }, dt: number, speedMps: number) => {
      const target = mover.path[0];
      if (!target) return false;
      const direction = target.clone().sub(mover.group.position); direction.y = 0;
      const dist = direction.length();
      if (dist < 0.09) { mover.path.shift(); return mover.path.length > 0; }
      direction.normalize();
      mover.group.position.addScaledVector(direction, Math.min(dist, dt * speedMps));
      const wanted = Math.atan2(direction.x, direction.z);
      let turn = wanted - mover.group.rotation.y;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      mover.group.rotation.y += turn * Math.min(1, dt * 5);
      return true;
    };

    const remainingFor = (actor: Actor): number => {
      if (!actor.order || actor.status === "listo" || actor.status === "entregado") return 0;
      if (actor.status === "montando") return actor.assemblyRemaining;
      let slowest = 0;
      for (const task of actor.tasks) {
        if (task.state === "hecha") continue;
        let ahead = 0;
        if (task.state === "cola") {
          for (const other of actors) {
            if (other.id >= actor.id) continue;
            for (const t of other.tasks) if (t.station === task.station && t.state !== "hecha") ahead += t.remaining;
          }
        }
        slowest = Math.max(slowest, ahead + task.remaining);
      }
      return slowest + ASSEMBLY_SECONDS;
    };

    const drawMonitors = () => {
      const active = actors.filter((a) => a.order && a.status !== "entregado" && a.status !== "pidiendo");
      // Monitor de cocina
      {
        const { ctx, texture } = kitchenMonitor;
        ctx.fillStyle = "#111827"; ctx.fillRect(0, 0, 1024, 560);
        ctx.fillStyle = "#f59e0b"; ctx.font = "900 54px system-ui"; ctx.textAlign = "left";
        ctx.fillText("COCINA", 36, 68);
        ctx.fillStyle = "#e5e7eb"; ctx.font = "700 34px system-ui"; ctx.textAlign = "right";
        ctx.fillText(`${active.filter((a) => a.status !== "listo").length} en marcha`, 988, 68);
        ctx.font = "800 30px system-ui"; ctx.textAlign = "left";
        const countStation = (station: DemoStation) => active.reduce((sum, a) => sum + a.tasks.filter((t) => t.station === station && t.state !== "hecha").length, 0);
        ctx.fillStyle = "#fca5a5"; ctx.fillText(`PARRILLA ${countStation("parrilla")}`, 36, 108);
        ctx.fillStyle = "#fda4af"; ctx.fillText(`MONTAJE ${countStation("montaje")}`, 290, 108);
        ctx.fillStyle = "#fdba74"; ctx.fillText(`FRITOS ${countStation("fritos")}`, 540, 108);
        ctx.fillStyle = "#93c5fd"; ctx.fillText(`TPV ${cashier.state === "caja" ? "en caja" : cashier.state === "montaBandeja" ? "monta bandeja" : "entregando"}`, 760, 108);
        const rows = active.filter((a) => a.status !== "listo").slice(0, 4);
        if (!rows.length) {
          ctx.fillStyle = "#9ca3af"; ctx.font = "700 44px system-ui"; ctx.textAlign = "center";
          ctx.fillText("Sin comandas", 512, 300);
        }
        rows.forEach((actor, i) => {
          const y = 126 + i * 104;
          ctx.fillStyle = i % 2 ? "#1f2937" : "#273449";
          ctx.beginPath(); ctx.roundRect(28, y, 968, 92, 18); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.font = "900 52px system-ui"; ctx.textAlign = "left";
          ctx.fillText(actor.order!.code, 52, y + 64);
          ctx.font = "600 30px system-ui"; ctx.fillStyle = "#d1d5db";
          const boxesInLane = actor.boxes.filter((box) => box.state === "carril").length;
          const detail = `${actor.channel === "online" ? "ONLINE " : ""}${actor.partySize > 1 ? `Grupo ${actor.partySize} · ` : ""}${actor.allergy ? "ALERGIA · " : ""}cajas ${boxesInLane}/${actor.boxes.length} en carriles · ${actor.order!.items.map((item) => item.name.replace(" autoservicio", "")).join(" + ")}`;
          ctx.fillText(detail.slice(0, 34), 300, y + 42);
          ctx.font = "800 30px system-ui";
          let x = 300;
          if (actor.status === "montando") {
            ctx.fillStyle = "#38bdf8"; ctx.fillText(`Montando ${formatClock(actor.assemblyRemaining)}`, x, y + 82);
          } else {
            for (const task of actor.tasks) {
              const text = task.state === "hecha" ? `${stationLabel(task.station)} ✓` : `${stationLabel(task.station)} ${formatClock(task.remaining)}`;
              ctx.fillStyle = task.state === "hecha" ? "#22c55e" : task.state === "haciendo" ? "#fbbf24" : "#9ca3af";
              ctx.fillText(text, x, y + 82);
              x += ctx.measureText(text).width + 34;
            }
          }
          const remaining = remainingFor(actor);
          ctx.textAlign = "right";
          ctx.fillStyle = remaining > 420 ? "#f87171" : "#22c55e";
          ctx.font = "900 46px system-ui";
          ctx.fillText(formatClock(remaining), 972, y + 64);
          ctx.textAlign = "left";
        });
        texture.needsUpdate = true;
      }
      // Monitor de pedidos para clientes
      {
        const { ctx, texture } = pickupMonitor;
        ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, 1024, 560);
        ctx.textAlign = "center";
        ctx.fillStyle = "#f59e0b"; ctx.font = "900 52px system-ui";
        ctx.fillText("RECOGIDA", 512, 66);
        ctx.font = "800 36px system-ui";
        ctx.fillStyle = "#9ca3af"; ctx.fillText("PREPARANDO", 256, 128);
        ctx.fillStyle = "#22c55e"; ctx.fillText("LISTO · ACÉRCATE", 768, 128);
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(512, 150); ctx.lineTo(512, 530); ctx.stroke();
        const preparing = active.filter((a) => a.status !== "listo").slice(0, 6);
        const ready = active.filter((a) => a.status === "listo").slice(0, 4);
        ctx.font = "800 54px system-ui"; ctx.fillStyle = "#e5e7eb";
        preparing.forEach((actor, i) => ctx.fillText(actor.order!.code, 256, 205 + i * 62));
        if (!preparing.length) { ctx.fillStyle = "#64748b"; ctx.fillText("—", 256, 260); }
        ready.forEach((actor, i) => {
          const y = 165 + i * 92;
          ctx.fillStyle = "#14532d"; ctx.beginPath(); ctx.roundRect(548, y, 440, 78, 18); ctx.fill();
          ctx.fillStyle = "#4ade80"; ctx.font = "900 58px system-ui";
          ctx.fillText(actor.order!.code, 768, y + 58);
        });
        if (!ready.length) { ctx.fillStyle = "#64748b"; ctx.font = "800 54px system-ui"; ctx.fillText("—", 768, 260); }
        texture.needsUpdate = true;
      }
    };

    const seatSpotsFor = (tableIndex: number) => {
      const [tx, tz] = TABLES[tableIndex];
      return [v(tx, tz + 0.95), v(tx + 0.95, tz), v(tx, tz - 0.95), v(tx - 0.95, tz)];
    };
    const reserveTable = (actor: Actor): boolean => {
      if (!actor.eatAtTable || actor.tableIndex !== undefined) return actor.tableIndex !== undefined;
      const freeTable = TABLES.findIndex((_, i) => !tableTakenBy.has(i) && !tableDirty.has(i));
      if (freeTable < 0) return false;
      tableTakenBy.set(freeTable, actor.id);
      actor.tableIndex = freeTable;
      actor.seat = seatSpotsFor(freeTable)[0];
      if (actor.accessible) actor.seat = v(TABLES[freeTable][0], TABLES[freeTable][1] + 1.14);
      return true;
    };
    const goToTableWait = (actor: Actor) => {
      if (actor.tableIndex === undefined || !actor.seat) return false;
      const [tx, tz] = TABLES[actor.tableIndex];
      actor.phase = "espera"; actor.waitingSeated = true; actor.timer = 0;
      setPath(actor, [v(actor.group.position.x, -1.85), v(5.9, -1.85), v(5.9, tz + 1.65), v(tx, tz + 1.65), actor.seat]);
      event = `${actor.order?.code} espera sentado en mesa ${actor.tableIndex + 1} mientras cocina prepara`;
      return true;
    };

    const placeOrder = (actor: Actor) => {
      actor.order = createGroupOrder(actor.id, actor.partySize);
      actor.boxes = createOrderBoxes(actor.order, actor.allergy).map((box) => ({ ...box, state: "cocina" as const }));
      actor.assemblyRemaining = 18 + actor.boxes.length * 9;
      actor.tasks = actor.order.tasks.map((task) => {
        const seconds = task.seconds + (actor.allergy && task.station === "montaje" ? 45 : 0);
        return { ...task, label: actor.allergy && task.station === "montaje" ? `${task.label} · ALERGIA sin queso` : task.label, total: seconds, remaining: seconds, state: "cola" as TaskState };
      });
      actor.status = "recibido";
      salesCents += actor.order.totalCents;
      if (actor.payment === "efectivo") cashCents += actor.order.totalCents;
      else cardCents += actor.order.totalCents;
      if (actor.channel === "caja") consumeSupplies(supplies, { bolsas: actor.partySize > 2 ? 2 : 1 });
      setLabel(actor.label, actor.order.code, actor.allergy ? "#7c3aed" : "#ffffff", actor.allergy ? "#ffffff" : "#21160a");
      event = `${actor.order.code} en cocina${actor.partySize > 1 ? ` · grupo de ${actor.partySize}` : ""}${actor.allergy ? " · ALERGIA: sin queso, bandeja separada" : ""} · listo en unos ${formatClock(actor.order.cookSeconds)}`;
      reserveTable(actor);
      if (actor.channel === "online") {
        actor.phase = "recoge";
      } else if (actor.order.includesDrink) {
        actor.phase = "bebidas"; actor.timer = 0;
        const drinkIndex = actors.filter((a) => a.phase === "bebidas" && a.id < actor.id).length;
        setPath(actor, [v(actor.group.position.x, -1.85), v(7.45, -1.85), v(7.45, -0.9 + Math.min(drinkIndex, 2) * 0.9)]);
      } else if (!goToTableWait(actor)) {
        actor.phase = "espera";
        setPath(actor, [v(actor.group.position.x, -0.4), actor.waitSpot]);
      }
    };

    const clock = new THREE.Clock();
    let raf = 0;
    const desiredCamera = new THREE.Vector3();
    const lookAt = new THREE.Vector3(0, 0.8, -0.6);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const dt = controlsRef.current.paused ? 0 : rawDt * controlsRef.current.speed;
      elapsed += dt;

      if (dt > 0) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) { spawnCustomer(false); spawnTimer = 50 + Math.random() * 45; }
        onlineTimer -= dt;
        if (onlineTimer <= 0) { spawnCustomer(true); onlineTimer = 420 + Math.random() * 360; }
        bathroomTimer -= dt;
        arqueoTimer -= dt;
        appccTimer -= dt;
        if (appccTimer <= 0) {
          appccTimer = 900;
          const fridge = Math.random() < 0.16 ? 7 : 2 + Math.round(Math.random() * 2);
          temps = `Nevera ${fridge}°C · Congelador ${-19 + Math.round(Math.random() * 2)}°C · Parrilla 180°C · Aceite ${oilQuality}%`;
          if (fridge > 5) {
            incident = "APPCC: nevera a 7°C, revisar puerta";
            event = "APPCC: nevera a 7°C; se revisa la puerta y se anota la temperatura";
            temps += " · revisar nevera";
          } else {
            if (incident.startsWith("APPCC")) incident = "Sin incidencias";
            event = `Control APPCC anotado: ${temps}`;
          }
        }
        spillTimer -= dt;
        if (spillTimer <= 0 && !spill.visible) {
          spillTimer = 1400 + Math.random() * 900;
          spill.visible = true;
          incident = "Derrame en sala";
          event = "Incidencia: bebida derramada en sala, cono puesto";
        }
        kioskJamTimer -= dt;
        if (kioskJamTimer <= 0) {
          kioskJamTimer = 1800 + Math.random() * 900;
          kioskJamUntil = elapsed + 240;
          incident = "Un quiosco averiado";
          event = "Incidencia: un quiosco se avería; la cola pasa al otro y a caja";
        }
        kioskJamSign.visible = elapsed < kioskJamUntil;
        if (!kioskJamSign.visible && incident === "Un quiosco averiado") incident = "Sin incidencias";
        expiryTimer -= dt;
        if (expiryTimer <= 0) {
          expiryTimer = 1500 + Math.random() * 700;
          const expiring = [supplyById(supplies, "verdura"), supplyById(supplies, "carne")]
            .find((supply) => supply.warehouse > 2);
          if (expiring) {
            expiring.warehouse -= 2; addKitchenWaste(bins); wasteKg += 0.4;
            event = `Caducidad: 2 ${expiring.unit} de ${expiring.label.toLowerCase()} a merma · rotación primero lo que antes caduca`;
          }
        }
        rotationTimer -= dt;
        if (rotationTimer <= 0) {
          const montaje = workers.find((w) => w.role === "montaje");
          const fritos = workers.find((w) => w.role === "fritos");
          const busy = actors.some((a) => a.tasks.some((t) => t.state !== "hecha"));
          if (montaje && fritos && montaje.state === "libre" && fritos.state === "libre" && !busy) {
            rotationTimer = 2400;
            [montaje.role, fritos.role] = [fritos.role, montaje.role];
            [montaje.name, fritos.name] = [fritos.name, montaje.name];
            [montaje.home, fritos.home] = [fritos.home, montaje.home];
            setLabel(montaje.label, montaje.name, "#ffffff", "#21160a");
            setLabel(fritos.label, fritos.name, "#ffffff", "#21160a");
            setPath(montaje, [montaje.home]); setPath(fritos, [fritos.home]);
            event = "Rotación de personal: montaje y fritos intercambian estación";
          } else rotationTimer = 240;
        }
        supplierTimer -= dt;
        if (supplierState === "fuera" && (supplierTimer <= 0 || warehouseLow(supplies).length >= 3)) {
          supplierState = "entra"; supplier.group.visible = true;
          supplier.group.position.set(-9.7, 0, -1.15);
          supplierPath = [v(-7.7, -1.15), v(-7.7, -1.85)];
          event = "Llega el proveedor por la puerta de servicio con cajas";
        } else if (supplierState !== "fuera") {
          const target = supplierPath[0];
          if (target) {
            const direction = target.clone().sub(supplier.group.position); direction.y = 0;
            const dist = direction.length();
            if (dist < 0.1) supplierPath.shift();
            else {
              direction.normalize();
              supplier.group.position.addScaledVector(direction, Math.min(dist, dt * 1.05));
              supplier.group.rotation.y = Math.atan2(direction.x, direction.z);
            }
            animatePerson(supplier, true, false, elapsed, 4.2);
          } else if (supplierState === "entra") {
            supplierState = "deja"; supplierTimerState = 0; supplier.group.rotation.y = -Math.PI / 2;
          } else if (supplierState === "deja") {
            supplierTimerState += dt;
            animatePerson(supplier, false, true, elapsed, 4.2);
            if (supplierTimerState >= 55) {
              const boxes = receiveSupplierDelivery(supplies);
              supplier.carry.visible = false;
              supplierState = "sale";
              supplierPath = [v(-9.7, -1.15)];
              supplierTimer = 2100;
              event = `Proveedor deja ${boxes} cajas en almacén/nevera/congelador y se va`;
            }
          } else if (supplierState === "sale") {
            supplier.group.visible = false; supplier.carry.visible = true; supplierState = "fuera";
          }
        }

        // Colas de quiosco y caja
        const kioskQueue = actors.filter((a) => a.channel === "quiosco" && ["entra", "cola", "pide"].includes(a.phase));
        const kioskJam = elapsed < kioskJamUntil;
        kioskQueue.forEach((actor, index) => {
          const spot = kioskJam
            ? v(-4.9, 2.2 + index * 0.95)
            : v(index % 2 === 0 ? -6.8 : -4.9, 2.2 + Math.floor(index / 2) * 0.95);
          const key = `q${spot.x},${spot.z}`;
          if (actor.phase !== "pide" && actor.routeKey !== key) { actor.routeKey = key; setPath(actor, [v(-6.2, 4.6), v(spot.x, 3.4), spot]); }
          if (index < (kioskJam ? 1 : 2) && actor.group.position.distanceTo(spot) < 0.22 && actor.phase !== "pide") {
            actor.phase = "pide"; actor.timer = 0; actor.path = [];
          } else if (actor.phase === "entra") actor.phase = "cola";
        });
        const cajaQueue = actors.filter((a) => a.channel === "caja" && ["entra", "cola", "pide"].includes(a.phase));
        cajaQueue.forEach((actor, index) => {
          const spot = v(6.6, -2.45 + index * 0.95);
          const key = `c${spot.z}`;
          if (actor.phase !== "pide" && actor.routeKey !== key) { actor.routeKey = key; setPath(actor, [v(-6.2, 4.6), v(-3.6, 4.6), v(-3.6, -1.85), v(6.6, -1.85), spot]); }
          if (index === 0 && actor.group.position.distanceTo(spot) < 0.25 && actor.phase !== "pide") {
            actor.phase = "pide"; actor.timer = 0; actor.path = [];
          } else if (actor.phase === "entra") actor.phase = "cola";
        });

        // Pedir: quiosco 40 s; caja solo avanza si el cajero está en caja
        for (const actor of actors) {
          if (actor.phase !== "pide") continue;
          actor.group.rotation.y = Math.PI;
          if (actor.channel === "caja" && cashier.state !== "caja" && cleaner.state !== "cubreCaja") continue;
          actor.timer += dt;
          if (actor.timer >= (actor.channel === "caja" ? 55 : 40)) placeOrder(actor);
        }

        // Trabajadores de cocina: coger tarea de su estación, hacerla, llevarla a montaje
        for (const worker of workers) {
          if (worker.role === "caja" || worker.role === "sala") continue;
          const station = worker.role as DemoStation;
          if (worker.state === "libre") {
            const nextActor = actors.find((a) => a.tasks.some((t) => t.station === station && t.state === "cola")
              && (station !== "montaje" || !a.tasks.some((t) => t.station === "parrilla" && t.state !== "hecha")));
            const assemblyActor = undefined;
            const nextTask = nextActor?.tasks.find((t) => t.station === station && t.state === "cola");
            const missing = nextTask ? missingSupplies(supplies, taskConsumption({ ...nextTask, seconds: nextTask.total })) : [];
            const lowHere = lowSupplies(supplies).filter((supply) => supply.place === station && supply.warehouse > 0);
            if (elapsed >= worker.breakAt && !nextActor && !assemblyActor) {
              worker.state = "aDescanso"; worker.timer = 0;
              setLabel(worker.label, `${worker.name} · descanso`, "#475569");
              setPath(worker, [v(-7.55, -5.5), v(-7.55, 2.9), v(-8.35, 3.35)]);
              event = `${worker.name} se va de descanso; su estación queda en pausa si entra comanda`;
            } else if (station === "fritos" && oilQuality < 35 && !assemblyActor) {
              worker.state = "aAceite"; worker.timer = 0;
              setPath(worker, [v(STATION_X.fritos, -5.5)]);
              event = "Fritos: aceite gastado, toca cambiarlo antes de seguir friendo";
            } else if (missing.length && !assemblyActor) {
              const supply = missing[0];
              if (supply.warehouse > 0) {
                worker.supplyId = supply.id; worker.state = "aAlmacen"; worker.timer = 0;
                setPath(worker, [v(-7.55, -5.5)]);
                event = `Falta ${supply.label.toLowerCase()} en ${stationLabel(station).toLowerCase()}: va a ${supply.storage} a por una caja`;
              } else {
                worker.state = "esperaSuministro"; worker.timer = 0;
                supplierTimer = Math.min(supplierTimer, 25);
                event = `Sin ${supply.label.toLowerCase()} ni en almacén: proveedor avisado, ${stationLabel(station)} espera`;
              }
            } else if (nextActor) {
              worker.actor = nextActor;
              worker.task = nextActor.tasks.find((t) => t.station === station && t.state === "cola");
              consumeSupplies(supplies, taskConsumption({ ...worker.task!, seconds: worker.task!.total }));
              worker.task!.state = "haciendo";
              if (nextActor.status === "recibido") nextActor.status = "cocinando";
              worker.state = "aEstacion";
              setPath(worker, [v(STATION_X[station], -5.5)]);
              event = `${stationLabel(station)}: ${worker.task!.label} (${nextActor.order?.code})`;
            } else if (lowHere.length) {
              const supply = lowHere[0];
              worker.supplyId = supply.id; worker.state = "aAlmacen"; worker.timer = 0;
              setPath(worker, [v(-7.55, -5.5)]);
              event = `${supply.label} bajo en ${stationLabel(station).toLowerCase()} (${supply.station} ${supply.unit}): repone desde ${supply.storage}`;
            } else {
              worker.idleTimer -= dt;
              if (worker.idleTimer <= 0) {
                worker.idleTimer = 45 + Math.random() * 40;
                worker.idleFlip = !worker.idleFlip;
                const prepX = station === "parrilla" ? -7.3 : station === "montaje" ? -4.6 : 0.2;
                worker.state = "reposicion";
                setPath(worker, [v(worker.idleFlip ? prepX : STATION_X[station], -5.5)]);
              }
            }
          } else if (worker.state === "aEstacion" && atPathEnd(worker)) {
            worker.state = "trabajando"; worker.group.rotation.y = 0;
          } else if (worker.state === "trabajando" && worker.task && worker.actor) {
            worker.group.rotation.y = 0;
            worker.group.position.x = STATION_X[station] + Math.sin(elapsed * 0.35 + worker.home.x) * 0.28;
            worker.task.remaining -= dt;
            if (worker.task.remaining <= 0) {
              worker.task.remaining = 0; worker.task.state = "hecha";
              if (station === "fritos") oilQuality = Math.max(0, oilQuality - 14);
              if (Math.random() < 0.07) {
                addKitchenWaste(bins); wasteKg += 0.25;
                event = `Merma en ${stationLabel(station).toLowerCase()}: producto caído a cubo orgánico · mermas ${wasteKg.toFixed(2).replace(".", ",")} kg`;
              }
              worker.carry.visible = true;
              if (station === "parrilla") {
                worker.state = "aMontajeDejar";
                setPath(worker, [v(STATION_X.montaje - 0.55, -5.5)]);
                event = `Parrilla termina la carne ${worker.actor.order?.code} y la lleva a montaje`;
              } else {
                worker.state = "aDispensador";
                const firstBox = worker.actor.boxes.find((box) => box.station === station && box.state === "cocina");
                setPath(worker, [v(firstBox ? LANE_X[firstBox.lane] : 2.35, -5.5)]);
                event = `${stationLabel(station)} deja cajas etiquetadas ${worker.actor.order?.code} en el dispensador`;
              }
            }
          } else if (worker.state === "aMontajeDejar" && atPathEnd(worker)) {
            worker.timer += dt;
            if (worker.timer > 6) {
              worker.timer = 0; worker.carry.visible = false;
              worker.actor = undefined; worker.task = undefined; worker.state = "libre";
            }
          } else if ((worker.state === "aDispensador" || worker.state === "esperaCarril") && worker.actor) {
            if (worker.state === "esperaCarril") worker.timer += dt;
            if (atPathEnd(worker) && (worker.state === "aDispensador" || worker.timer > 20)) {
              worker.timer = 0;
              const pending = worker.actor.boxes.filter((box) => box.station === station && box.state === "cocina");
              let deposited = 0;
              let fullLane: DemoLaneId | undefined;
              for (const box of pending) {
                if (laneQueues[box.lane].length >= LANE_CAPACITY) { fullLane = box.lane; break; }
                box.state = "carril";
                laneQueues[box.lane].push({ actor: worker.actor, box });
                deposited += 1;
              }
              refreshLaneVisuals();
              if (fullLane) {
                worker.state = "esperaCarril";
                event = `Cuello de botella: carril de ${LANE_LABELS[fullLane].toLowerCase()} lleno (${LANE_CAPACITY}/${LANE_CAPACITY}); ${stationLabel(station)} espera con la caja`;
              } else {
                if (deposited) {
                  const labels = pending.slice(0, deposited).map((box) => boxLabelText(worker.actor!.order!.code, box)).join(" · ");
                  event = `En carriles: ${labels}`;
                }
                worker.carry.visible = false;
                worker.actor = undefined; worker.task = undefined; worker.state = "libre";
              }
            }
          } else if (worker.state === "reposicion" && atPathEnd(worker)) {
            worker.state = "libre";
          } else if (worker.state === "aAlmacen" && atPathEnd(worker)) {
            worker.group.rotation.y = -Math.PI / 2;
            worker.timer += dt;
            if (worker.timer > 22) {
              worker.timer = 0; worker.carry.visible = true; worker.state = "vuelveEstacion";
              setPath(worker, [v(STATION_X[station], -5.5)]);
            }
          } else if (worker.state === "vuelveEstacion" && atPathEnd(worker)) {
            worker.timer += dt;
            if (worker.timer > 14 && worker.supplyId) {
              const supply = supplyById(supplies, worker.supplyId);
              const moved = restockSupply(supply);
              worker.timer = 0; worker.carry.visible = false; worker.supplyId = undefined; worker.state = "libre";
              event = `${supply.label} repuesto: +${moved} ${supply.unit} en ${stationLabel(station).toLowerCase()} · quedan ${supply.warehouse} en ${supply.storage}`;
            }
          } else if (worker.state === "esperaSuministro") {
            worker.timer += dt;
            if (worker.timer > 45) { worker.timer = 0; worker.state = "libre"; }
          } else if (worker.state === "aAceite" && atPathEnd(worker)) {
            worker.state = "cambioAceite"; worker.timer = 0; worker.group.rotation.y = 0;
            event = "Fritos cambiando el aceite: vacía, limpia y echa aceite nuevo";
          } else if (worker.state === "cambioAceite") {
            worker.timer += dt;
            if (worker.timer >= 180) {
              consumeSupplies(supplies, { aceite: Math.min(6, supplyById(supplies, "aceite").station) });
              addKitchenWaste(bins); wasteKg += 1.2; oilQuality = 100;
              worker.timer = 0; worker.state = "libre";
              event = "Aceite de fritos cambiado · aceite usado a merma";
            }
          } else if (worker.state === "aDescanso" && atPathEnd(worker)) {
            worker.state = "descanso"; worker.timer = 0; worker.group.rotation.y = Math.PI / 2;
          } else if (worker.state === "descanso") {
            worker.timer += dt;
            if (worker.timer >= 300) {
              worker.timer = 0; worker.breakAt = elapsed + 3300 + Math.random() * 900;
              setLabel(worker.label, worker.name, "#ffffff", "#21160a");
              worker.state = "vuelveDescanso";
              setPath(worker, [v(-7.55, 2.9), v(-7.55, -5.5), worker.home]);
              event = `${worker.name} vuelve del descanso`;
            }
          } else if (worker.state === "vuelveDescanso" && atPathEnd(worker)) {
            worker.state = "libre";
          }
        }

        // Pedido completo en carriles: pasa a montaje de bandeja por pedidos TPV
        for (const actor of actors) {
          if ((actor.status === "cocinando" || actor.status === "recibido")
            && actor.tasks.length > 0 && actor.tasks.every((t) => t.state === "hecha")
            && actor.boxes.length > 0 && actor.boxes.every((box) => box.state === "carril")) {
            actor.status = "montando";
            event = `${actor.order?.code} completo en dispensador (${actor.boxes.length} cajas): pedidos TPV monta la bandeja`;
          }
        }

        // Sala/limpieza: mesas, cubos, baños, derrames, reposición de sala y cubrir caja
        {
          const dirtyTable = [...tableDirty][0];
          const fullBin = fullestBin(bins);
          const lowSala = lowSupplies(supplies).filter((supply) =>
            (supply.place === "bebidas" || supply.place === "sala") && supply.warehouse > 0);
          if (cleaner.state === "libre") {
            if (spill.visible) {
              cleaner.state = "aDerrame"; cleaner.job = "Derrame en sala";
              setPath(cleaner, [v(2.6, 2.85)]);
              event = "Sala va a limpiar el derrame y pone el cono";
            } else if (dirtyTable !== undefined) {
              cleaner.tableIndex = dirtyTable; cleaner.state = "aMesa"; cleaner.job = `Limpiar mesa ${dirtyTable + 1}`;
              const [tx, tz] = TABLES[dirtyTable];
              setPath(cleaner, [v(3.9, 4.65), v(5.9, 4.65), v(5.9, tz + 1.65), v(tx, tz + 1.45)]);
              event = `Sala va a limpiar la mesa ${dirtyTable + 1}`;
            } else if (fullBin.level >= 72) {
              cleaner.binId = fullBin.id; cleaner.state = "aCubo"; cleaner.job = `Vaciar ${BIN_LABELS[fullBin.id].toLowerCase()}`;
              const binX = fullBin.id === "organico" ? -0.85 : fullBin.id === "envases" ? 0.05 : 0.95;
              setPath(cleaner, [v(binX, 5.05)]);
              event = `Cubo de ${BIN_LABELS[fullBin.id].toLowerCase()} al ${fullBin.level}%: sala lo vacía`;
            } else if (bathroomTimer <= 0) {
              cleaner.state = "aBano"; cleaner.job = "Revisar y limpiar baños";
              setPath(cleaner, [v(5.9, 4.65), v(8.0, 4.65), v(8.35, 4.25)]);
              event = "Sala revisa y limpia los baños";
            } else if (lowSala.length) {
              const supply = lowSala[0];
              cleaner.supplyId = supply.id; cleaner.state = "aAlmacenSala"; cleaner.job = `Reponer ${supply.label.toLowerCase()}`;
              setPath(cleaner, [v(-3.6, 4.6), v(-3.6, -1.55), v(-7.55, -1.55)]);
              event = `${supply.label} bajo (${supply.station} ${supply.unit}): sala repone desde almacén`;
            } else if ((cashier.state === "descanso" || cashier.state === "aDescanso") && cajaQueue.length) {
              cleaner.state = "aCubreCaja"; cleaner.job = "Cubrir pedidos TPV";
              setPath(cleaner, [v(4.85, 4.65), v(4.85, -4.8), CAJA_HOME]);
              event = "Sala cubre pedidos TPV mientras el cajero descansa";
            } else if (elapsed >= cleaner.breakAt) {
              cleaner.state = "aDescansoSala"; cleaner.timer = 0; cleaner.job = "Descanso";
              setLabel(cleaner.label, "Sala · descanso", "#475569");
              setPath(cleaner, [v(-3.6, 4.6), v(-8.35, 3.65)]);
              event = "Sala se va de descanso; mesas y cubos esperan si no hay urgencia";
            } else {
              cleaner.idleTimer -= dt;
              if (cleaner.idleTimer <= 0) {
                cleaner.idleTimer = 70 + Math.random() * 60;
                cleaner.idleFlip = !cleaner.idleFlip;
                cleaner.state = "patrulla";
                setPath(cleaner, cleaner.idleFlip ? [v(7.0, 4.65), v(7.45, 0.4)] : [v(2.9, 4.65)]);
              }
            }
          } else if (cleaner.state === "patrulla" && atPathEnd(cleaner)) {
            cleaner.state = "libre";
          } else if (cleaner.state === "aDerrame" && atPathEnd(cleaner)) {
            cleaner.state = "limpiaDerrame"; cleaner.timer = 0;
          } else if (cleaner.state === "limpiaDerrame") {
            cleaner.timer += dt;
            if (cleaner.timer >= 120) {
              consumeSupplies(supplies, { limpieza: Math.min(1, supplyById(supplies, "limpieza").station) });
              spill.visible = false; incident = "Sin incidencias";
              cleaner.timer = 0; cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(2.9, 4.65)]);
              event = "Derrame limpio y suelo seco";
            }
          } else if (cleaner.state === "aMesa" && atPathEnd(cleaner)) {
            cleaner.state = "limpiaMesa"; cleaner.timer = 0; cleaner.group.rotation.y = Math.PI;
          } else if (cleaner.state === "limpiaMesa" && cleaner.tableIndex !== undefined) {
            cleaner.timer += dt;
            if (cleaner.timer >= 75) {
              consumeSupplies(supplies, {
                limpieza: Math.min(1, supplyById(supplies, "limpieza").station),
                servilletas: Math.min(2, supplyById(supplies, "servilletas").station),
              });
              tableDirty.delete(cleaner.tableIndex);
              tableDirtyProps[cleaner.tableIndex].visible = false;
              event = `Mesa ${cleaner.tableIndex + 1} limpia y lista`;
              cleaner.tableIndex = undefined; cleaner.timer = 0; cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(5.9, 4.65), v(2.9, 4.65)]);
            }
          } else if (cleaner.state === "aCubo" && atPathEnd(cleaner)) {
            cleaner.state = "sacaBolsa"; cleaner.timer = 0; cleaner.group.rotation.y = 0;
          } else if (cleaner.state === "sacaBolsa") {
            cleaner.timer += dt;
            if (cleaner.timer >= 35) {
              cleaner.timer = 0; cleaner.bag.visible = true; cleaner.state = "aContenedor";
              setPath(cleaner, [v(-3.6, 5.05), v(-7.35, 5.05), v(-7.55, 5.65)]);
            }
          } else if (cleaner.state === "aContenedor" && atPathEnd(cleaner)) {
            cleaner.state = "tiraBolsa"; cleaner.timer = 0; cleaner.group.rotation.y = -Math.PI / 2;
          } else if (cleaner.state === "tiraBolsa" && cleaner.binId) {
            cleaner.timer += dt;
            if (cleaner.timer >= 28) {
              emptyBin(bins, cleaner.binId);
              event = `Cubo de ${BIN_LABELS[cleaner.binId].toLowerCase()} vacío y con bolsa nueva`;
              cleaner.binId = undefined; cleaner.bag.visible = false; cleaner.timer = 0; cleaner.job = undefined;
              cleaner.state = "vuelveSala";
              setPath(cleaner, [v(-3.6, 5.05), v(2.9, 4.65)]);
            }
          } else if (cleaner.state === "aBano" && atPathEnd(cleaner)) {
            cleaner.state = "limpiaBano"; cleaner.timer = 0; cleaner.group.rotation.y = 0;
          } else if (cleaner.state === "limpiaBano") {
            cleaner.timer += dt;
            if (cleaner.timer >= 150) {
              consumeSupplies(supplies, {
                limpieza: Math.min(2, supplyById(supplies, "limpieza").station),
                servilletas: Math.min(4, supplyById(supplies, "servilletas").station),
              });
              bathroomTimer = 1500;
              cleaner.timer = 0; cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(5.9, 4.65), v(2.9, 4.65)]);
              event = "Baños limpios, con papel y jabón";
            }
          } else if (cleaner.state === "aAlmacenSala" && atPathEnd(cleaner)) {
            cleaner.state = "cogeCajaSala"; cleaner.timer = 0; cleaner.group.rotation.y = -Math.PI / 2;
          } else if (cleaner.state === "cogeCajaSala") {
            cleaner.timer += dt;
            if (cleaner.timer >= 22) {
              cleaner.timer = 0; cleaner.carry.visible = true; cleaner.state = "reponeSala";
              const supply = cleaner.supplyId ? supplyById(supplies, cleaner.supplyId) : undefined;
              const target = supply?.place === "bebidas" ? v(7.45, -0.15) : v(7.0, 1.35);
              setPath(cleaner, [v(-3.6, -1.55), v(-3.6, 4.6), v(5.9, 4.6), target]);
            }
          } else if (cleaner.state === "reponeSala" && atPathEnd(cleaner)) {
            cleaner.timer += dt;
            if (cleaner.timer >= 16 && cleaner.supplyId) {
              const supply = supplyById(supplies, cleaner.supplyId);
              const moved = restockSupply(supply);
              event = `${supply.label} repuesto en sala/bebidas: +${moved} ${supply.unit}`;
              cleaner.supplyId = undefined; cleaner.carry.visible = false; cleaner.timer = 0; cleaner.job = undefined;
              cleaner.state = "vuelveSala";
              setPath(cleaner, [v(2.9, 4.65)]);
            }
          } else if (cleaner.state === "aCubreCaja" && atPathEnd(cleaner)) {
            cleaner.state = "cubreCaja"; cleaner.group.rotation.y = 0;
          } else if (cleaner.state === "cubreCaja") {
            cleaner.group.rotation.y = 0;
            if (cashier.state === "caja") {
              cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(4.85, -4.8), v(4.85, 4.65), v(2.9, 4.65)]);
              event = "Pedidos TPV vuelve a caja; sala sigue con mesas y limpieza";
            }
          } else if (cleaner.state === "aDescansoSala" && atPathEnd(cleaner)) {
            cleaner.state = "descansoSala"; cleaner.timer = 0;
          } else if (cleaner.state === "descansoSala") {
            cleaner.timer += dt;
            if (cleaner.timer >= 300 || spill.visible || tableDirty.size > 1) {
              cleaner.timer = 0; cleaner.breakAt = elapsed + 3300;
              setLabel(cleaner.label, cleaner.name, "#ffffff", "#21160a");
              cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(2.9, 4.65)]);
              event = "Sala vuelve del descanso";
            }
          } else if (cleaner.state === "vuelveSala" && atPathEnd(cleaner)) {
            cleaner.state = "libre";
          }
        }

        // Cajero: atiende caja y, cuando hay listo, va a por la bandeja y entrega
        {
          const readyActor = actors.find((a) => a.status === "listo");
          const assemblyActor = actors.find((a) => a.status === "montando");
          const servingCaja = cajaQueue.some((a) => a.phase === "pide");
          if (cashier.state === "caja") {
            cashier.group.rotation.y = 0;
            if (elapsed >= cashier.breakAt && !readyActor && !servingCaja && !cajaQueue.length) {
              cashier.state = "aDescansoCaja"; cashier.timer = 0;
              setLabel(cashier.label, "Pedidos TPV · descanso", "#475569");
              setPath(cashier, [v(4.85, -4.8), v(4.85, 4.65), v(-3.6, 4.6), v(-8.05, 3.65)]);
              event = "Pedidos TPV se va de descanso; sala cubre la caja si viene alguien";
            } else if (arqueoTimer <= 0 && !readyActor && !servingCaja && !cajaQueue.length) {
              cashier.state = "arqueo"; cashier.timer = 0;
              event = `Arqueo de caja: efectivo ${formatEuro(cashCents)} · tarjeta/online ${formatEuro(cardCents)}`;
            } else if (assemblyActor && !servingCaja) {
              cashier.actor = assemblyActor; cashier.state = "aDispensadorTPV"; cashier.timer = 0; cashier.assemblyTaken = 0;
              setPath(cashier, [v(4.85, -4.8), v(4.85, -2.95), v(2.35, -2.95)]);
              event = `Montador de pedidos TPV va al dispensador por ${assemblyActor.order?.code} (${assemblyActor.boxes.length} cajas)`;
            } else if (readyActor && !servingCaja) {
              cashier.actor = readyActor; cashier.state = "aPase";
              setPath(cashier, [v(4.85, -4.8), v(4.85, -2.95), v(3.35, -2.95)]);
              event = `Pedidos TPV va a por la bandeja ${readyActor.order?.code}`;
            }
          } else if (cashier.state === "aDispensadorTPV" && atPathEnd(cashier)) {
            cashier.state = "montaBandeja"; cashier.timer = 0; cashier.tray.visible = true;
            cashier.group.rotation.y = Math.PI;
          } else if (cashier.state === "montaBandeja" && cashier.actor) {
            cashier.group.rotation.y = Math.PI;
            cashier.timer += dt;
            cashier.actor.assemblyRemaining = Math.max(0, cashier.actor.assemblyRemaining - dt);
            const shouldTake = Math.min(cashier.actor.boxes.length, Math.floor(cashier.timer / 9));
            while (cashier.assemblyTaken < shouldTake) {
              const box = cashier.actor.boxes[cashier.assemblyTaken];
              const queue = laneQueues[box.lane];
              const index = queue.findIndex((entry) => entry.box.id === box.id);
              if (index < 0) {
                event = `Cuello de botella: falta la caja ${boxLabelText(cashier.actor.order!.code, box)} en su carril`;
                break;
              }
              queue.splice(index, 1);
              box.state = "bandeja";
              cashier.assemblyTaken += 1;
              refreshLaneVisuals();
              event = `TPV coge del carril ${LANE_LABELS[box.lane].toLowerCase()}: ${boxLabelText(cashier.actor.order!.code, box)}`;
            }
            if (cashier.assemblyTaken >= cashier.actor.boxes.length && cashier.timer >= cashier.actor.boxes.length * 9 + 12) {
              cashier.actor.status = "listo";
              setLabel(cashier.actor.label, cashier.actor.order!.code, "#16a34a");
              cashier.state = "aEntregar"; cashier.timer = 0;
              setPath(cashier, [v(4.85, -2.95), v(4.85, -2.3), v(3.55, -2.3)]);
              event = `${cashier.actor.order!.code} bandeja montada con ${cashier.actor.boxes.length} cajas etiquetadas · LISTO en el monitor`;
            }
          } else if (cashier.state === "aPase" && atPathEnd(cashier)) {
            cashier.timer += dt;
            if (cashier.timer > 5) {
              cashier.timer = 0; cashier.tray.visible = true; cashier.state = "aEntregar";
              setPath(cashier, [v(4.85, -2.95), v(4.85, -2.3), v(3.55, -2.3)]);
            }
          } else if (cashier.state === "aEntregar" && atPathEnd(cashier)) {
            cashier.state = "entregando"; cashier.timer = 0;
          } else if (cashier.state === "entregando" && cashier.actor) {
            const customer = cashier.actor;
            cashier.group.rotation.y = -Math.PI / 2;
            const deliverySpot = customer.channel === "online" ? v(4.35, -2.3) : v(2.8, -2.3);
            if (customer.phase === "recoge" && customer.group.position.distanceTo(deliverySpot) < 1.15) {
              cashier.timer += dt;
              if (cashier.timer > 8) {
                cashier.tray.visible = false;
                customer.cup.visible = false;
                customer.label.visible = false;
                customer.status = "entregado"; customer.deliveredAt = elapsed;
                served += 1; waitTotal += elapsed - customer.bornAt;
                if (customer.channel === "online") {
                  customer.bag.visible = true; customer.tray.visible = false;
                  customer.phase = "sale";
                  setPath(customer, [v(9.7, -2.3)]);
                  event = `${customer.order?.code} entregado al rider en recogida online`;
                } else if (customer.tableIndex !== undefined && customer.seat) {
                  customer.tray.visible = true;
                  const [tx, tz] = TABLES[customer.tableIndex];
                  customer.phase = "come"; customer.timer = 0; customer.waitingSeated = false;
                  setPath(customer, [v(4.85, -1.85), v(5.9, -1.85), v(5.9, tz + 1.65), v(tx, tz + 1.65), customer.seat]);
                  event = `${customer.order?.code} vuelve a su mesa ${customer.tableIndex + 1} con la bandeja${customer.partySize > 1 ? ` para ${customer.partySize}` : ""}`;
                } else if (customer.eatAtTable && reserveTable(customer) && customer.seat && customer.tableIndex !== undefined) {
                  customer.tray.visible = true;
                  const [tx, tz] = TABLES[customer.tableIndex];
                  customer.phase = "come"; customer.timer = 0;
                  setPath(customer, [v(4.85, -1.85), v(5.9, -1.85), v(5.9, tz + 1.65), v(tx, tz + 1.65), customer.seat]);
                  event = `${customer.order?.code} se sienta a comer en mesa ${customer.tableIndex + 1}`;
                } else if (customer.eatAtTable && actors.filter((a) => a.phase === "espera" && a.status === "entregado").length < 2) {
                  customer.tray.visible = true;
                  customer.phase = "espera"; customer.timer = 0;
                  setPath(customer, [v(3.6, -1.2), customer.waitSpot]);
                  event = `Mesas llenas o sucias: ${customer.order?.code} espera mesa limpia con la bandeja`;
                } else {
                  customer.bag.visible = true; customer.tray.visible = false;
                  consumeSupplies(supplies, { bolsas: Math.min(customer.partySize > 2 ? 2 : 1, supplyById(supplies, "bolsas").station) });
                  customer.phase = "sale";
                  setPath(customer, [v(0, -1.85), v(-3.6, -1.85), v(-3.6, 4.6), v(-6.2, 4.6), v(-6.2, 6.7)]);
                  event = `${customer.order?.code} se lo lleva en bolsa para fuera`;
                }
                cashier.actor = undefined; cashier.state = "vuelveCaja";
                setPath(cashier, [v(4.85, -2.3), v(4.85, -4.8), CAJA_HOME]);
              }
            }
          } else if (cashier.state === "vuelveCaja" && atPathEnd(cashier)) {
            cashier.state = "caja";
            event = "Pedidos TPV: de vuelta en caja";
          } else if (cashier.state === "arqueo") {
            cashier.group.rotation.y = 0;
            cashier.timer += dt;
            if (cashier.timer >= 90) {
              cashier.timer = 0; arqueoTimer = 1500; cashier.state = "caja";
              event = "Caja cuadrada al céntimo";
            }
          } else if (cashier.state === "aDescansoCaja" && atPathEnd(cashier)) {
            cashier.state = "descansoCaja"; cashier.timer = 0;
          } else if (cashier.state === "descansoCaja") {
            cashier.timer += dt;
            if (cashier.timer >= 300) {
              cashier.timer = 0; cashier.breakAt = elapsed + 3300;
              setLabel(cashier.label, cashier.name, "#ffffff", "#21160a");
              cashier.state = "vuelveCaja";
              setPath(cashier, [v(-3.6, 4.6), v(4.85, 4.65), v(4.85, -4.8), CAJA_HOME]);
              event = "Pedidos TPV vuelve del descanso";
            }
          }
        }

        // Clientes
        for (const actor of actors) {
          let moving = false;
          let seated = false;
          if (actor.phase === "bebidas") {
            const spotZ = actor.path[actor.path.length - 1]?.z ?? -0.9;
            if (atPathEnd(actor) || actor.group.position.distanceTo(v(7.45, spotZ)) < 0.2) {
              actor.path = [];
              actor.group.rotation.y = Math.PI / 2;
              actor.cup.visible = true;
              const drinkNeed = { vasos: actor.partySize, bebida: actor.partySize, hielo: actor.partySize, salsas: actor.partySize, servilletas: actor.partySize * 2 };
              if (missingSupplies(supplies, drinkNeed).length) {
                event = `Falta ${missingSupplies(supplies, drinkNeed)[0].label.toLowerCase()} en bebidas: sala repone`;
              } else {
                if (actor.timer === 0) consumeSupplies(supplies, drinkNeed);
                actor.timer += dt;
              }
              if (actor.timer >= DRINK_FILL_SECONDS * Math.min(actor.partySize, 3)) {
                actor.timer = 0;
                if (actor.status === "listo") {
                  actor.phase = "recoge";
                  const index = actors.filter((a) => a.phase === "recoge").length;
                  setPath(actor, [v(7.45, -1.85), v(PICKUP_SPOTS[Math.min(index, 2)].x, -1.85), PICKUP_SPOTS[Math.min(index, 2)]]);
                } else if (!goToTableWait(actor)) {
                  actor.phase = "espera";
                  setPath(actor, [v(7.45, -1.85), v(actor.waitSpot.x, -1.2), actor.waitSpot]);
                  event = `${actor.order?.code} se ha puesto la bebida y espera de pie`;
                }
              }
            }
          } else if (actor.phase === "espera" && actor.status === "listo") {
            actor.phase = "recoge"; actor.waitingSeated = false;
            const index = actors.filter((a) => a.phase === "recoge" && a.id !== actor.id).length;
            const spot = PICKUP_SPOTS[Math.min(index, 2)];
            setPath(actor, [v(actor.group.position.x, -1.85), v(spot.x, -1.85), spot]);
          } else if (actor.phase === "espera" && actor.status === "entregado") {
            // Esperando mesa con la bandeja
            actor.timer += dt;
            if (reserveTable(actor) && actor.tableIndex !== undefined && actor.seat) {
              const [tx, tz] = TABLES[actor.tableIndex];
              actor.phase = "come"; actor.timer = 0;
              setPath(actor, [v(3.9, -0.6), v(5.9, -0.6), v(5.9, tz + 1.65), v(tx, tz + 1.65), actor.seat]);
              event = `${actor.order?.code} ya tiene mesa limpia y se sienta`;
            } else if (actor.timer > 240) {
              actor.phase = "sale"; actor.tray.visible = false; actor.bag.visible = true;
              setPath(actor, [v(-6.2, 4.6), v(-6.2, 6.7)]);
              event = `${actor.order?.code} se cansa de esperar mesa y se lo lleva`;
            }
          } else if (actor.phase === "espera" && actor.waitingSeated && actor.tableIndex !== undefined && actor.seat) {
            if (actor.group.position.distanceTo(actor.seat) < 0.18 && atPathEnd(actor)) {
              seated = true;
              actor.group.rotation.y = Math.PI;
              actor.cup.visible = actor.order?.includesDrink ?? false;
            }
          } else if (actor.phase === "come") {
            if (actor.seat && actor.group.position.distanceTo(actor.seat) < 0.18 && atPathEnd(actor)) {
              seated = true;
              actor.group.rotation.y = Math.PI;
              actor.tray.visible = false;
              const tableIndex = actor.tableIndex;
              if (tableIndex !== undefined) {
                tableFood[tableIndex].tray.visible = true;
                const progress = Math.min(1, actor.timer / 480);
                const foodScale = Math.max(0.18, 1 - progress * 0.82);
                tableFood[tableIndex].food.scale.set(foodScale, Math.max(0.35, foodScale), foodScale);
                tableFood[tableIndex].tray.scale.setScalar(1 + (actor.partySize - 1) * 0.16);
              }
              actor.timer += dt;
              if (actor.timer >= 480) {
                actor.timer = 0;
                actor.phase = "sale";
                actor.tray.visible = true;
                if (tableIndex !== undefined) {
                  tableFood[tableIndex].tray.visible = false;
                  tableTakenBy.delete(tableIndex);
                  tableDirty.add(tableIndex);
                  tableDirtyProps[tableIndex].visible = true;
                  actor.tableIndex = undefined;
                }
                setPath(actor, [v(actor.group.position.x, 4.85), v(0.05, 4.85), v(0.05, 5.08)]);
                event = `${actor.order?.code} termina de comer, recoge la bandeja y va a los cubos`;
              }
            }
          } else if (actor.phase === "sale" && actor.tray.visible && actor.group.position.distanceTo(v(0.05, 5.08)) < 0.28 && atPathEnd(actor)) {
            actor.timer += dt;
            actor.group.rotation.y = 0;
            if (actor.timer > 18) {
              actor.timer = 0; actor.tray.visible = false;
              addTrayWaste(bins, actor.order?.includesDrink ?? false);
              trayCount = Math.min(8, trayCount + 1);
              setPath(actor, [v(-6.2, 5.05), v(-6.2, 6.7)]);
              event = `Restos separados: orgánico ${bins.organico}% · envases ${bins.envases}% · papel ${bins.papel}% · bandeja en su mueble`;
            }
          }
          if (actor.phase !== "pide" && !seated) {
            moving = followPath(actor, dt, actor.tray.visible ? 1.12 : 1.35);
          }
          animatePerson(actor, moving, actor.phase === "pide" || actor.phase === "bebidas", elapsed, actor.id * 1.7, seated);
        }
        // Acompañantes: siguen al grupo, esperan sentados y comen juntos
        for (const actor of actors) {
          actor.companions.forEach((mate, mateIndex) => {
            let mateSeated = false;
            const atTable = actor.tableIndex !== undefined && ["espera", "recoge", "come"].includes(actor.phase);
            if (mate.bathroomTimer > 0) {
              mate.bathroomTimer -= dt;
              if (mate.bathroomTimer <= 0 && actor.tableIndex !== undefined) {
                const seat = seatSpotsFor(actor.tableIndex)[mate.seatIndex];
                setPath(mate, [v(5.9, 4.65), v(5.9, TABLES[actor.tableIndex][1] + 1.65), seat]);
              }
            } else if (atTable && actor.tableIndex !== undefined) {
              const seat = seatSpotsFor(actor.tableIndex)[mate.seatIndex];
              if (mate.group.position.distanceTo(seat) > 0.2 && mate.path.length === 0) {
                const [tx, tz] = TABLES[actor.tableIndex];
                setPath(mate, [v(5.9, tz + 1.65), v(tx + (mate.seatIndex === 1 ? 1.55 : mate.seatIndex === 3 ? -1.55 : 0), tz + (mate.seatIndex === 2 ? -1.55 : 1.65)), seat]);
              }
              if (mate.group.position.distanceTo(seat) < 0.2 && mate.path.length === 0) {
                mateSeated = true;
                mate.group.rotation.y = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][mate.seatIndex];
                mate.cup.visible = actor.phase === "come";
                if (actor.waitingSeated && Math.random() < dt / 900) {
                  mate.bathroomTimer = 150;
                  setPath(mate, [v(5.9, 4.65), v(8.35, 4.25)]);
                  event = `Un acompañante de ${actor.order?.code} va al baño mientras espera`;
                }
              }
            } else if (actor.phase !== "sale" || mate.group.position.z < 6.45) {
              const behind = actor.group.position.clone();
              behind.x += Math.sin(actor.group.rotation.y + Math.PI) * (0.75 + mateIndex * 0.55);
              behind.z += Math.cos(actor.group.rotation.y + Math.PI) * (0.75 + mateIndex * 0.55);
              behind.x += (mateIndex % 2 ? 0.42 : -0.42);
              if (mate.group.position.distanceTo(behind) > 0.55 && mate.path.length === 0) setPath(mate, [behind]);
              mate.cup.visible = false;
            }
            const mateMoving = mateSeated ? false : followPath(mate, dt, mate.child ? 1.05 : 1.3);
            animatePerson(mate, mateMoving, false, elapsed, actor.id * 2.3 + mateIndex, mateSeated);
          });
        }
        for (const worker of workers) {
          const moving = followPath(worker, dt, worker.tray.visible || worker.carry.visible || worker.bag.visible ? 1.12 : 1.28);
          const working = ["trabajando", "montando", "caja", "entregando", "limpiaMesa", "limpiaBano", "limpiaDerrame", "cambioAceite", "arqueo", "cubreCaja"].includes(worker.state);
          animatePerson(worker, moving, working && !moving, elapsed, worker.home.x * 2.1);
        }
        for (let i = actors.length - 1; i >= 0; i--) {
          const actor = actors[i];
          if (actor.phase === "sale" && !actor.tray.visible && (actor.group.position.z > 6.45 || actor.group.position.x > 9.55)) {
            scene.remove(actor.group);
            actor.companions.forEach((mate) => scene.remove(mate.group));
            actors.splice(i, 1);
          }
        }
        const ready = actors.filter((a) => a.status === "listo");
        passTrays.forEach((tray, i) => { tray.visible = i < ready.length && !cashier.tray.visible; });

        // Niveles visibles: cubos, bandejas, cajas de almacén y cajones de estación
        (Object.keys(binLevels) as DemoBinId[]).forEach((id) => {
          const level = Math.max(0.04, bins[id] / 100);
          binLevels[id].scale.y = level;
          binLevels[id].position.y = 0.12 + level * 0.45;
        });
        trayStack.forEach((tray, i) => { tray.visible = i < trayCount; });
        const warehouseTotal = supplies.reduce((sum, supply) => sum + supply.warehouse, 0);
        warehouseBoxes.forEach((crate, i) => { crate.visible = i < Math.max(1, Math.min(10, Math.round(warehouseTotal / 55))); });
        stationCrates.forEach(({ station, crate }) => {
          const stationTotal = supplies.filter((supply) => supply.place === station).reduce((sum, supply) => sum + supply.station, 0);
          crate.scale.y = Math.max(0.25, Math.min(1.25, stationTotal / 28));
        });
        drinkCrates.forEach((crate, i) => {
          crate.visible = supplyById(supplies, "vasos").station + supplyById(supplies, "bebida").station > i * 14;
        });

        monitorTimer -= rawDt;
        if (monitorTimer <= 0) { monitorTimer = 0.5; drawMonitors(); }
        panelTimer -= rawDt;
        if (panelTimer <= 0) {
          panelTimer = 0.25;
          const visible = actors.filter((a) => a.order).slice(-6).reverse();
          setPanel({
            salesCents, served,
            active: actors.filter((a) => a.status !== "entregado").length,
            averageSeconds: served ? waitTotal / served : 0,
            event,
            readyCodes: ready.map((a) => a.order!.code),
            tablesFree: TABLES.length - tableTakenBy.size - tableDirty.size, tablesTotal: TABLES.length,
            supplies: supplies.map((supply) => ({ id: supply.id, label: supply.label, station: supply.station, warehouse: supply.warehouse, low: supply.station <= supply.lowAt }))
              .sort((a, b) => Number(b.low) - Number(a.low)),
            bins: { ...bins }, tablesDirty: tableDirty.size, wasteKg,
            cleaner: cleaner.job ?? (cleaner.state === "libre" ? "En sala" : cleaner.state),
            temps, oilQuality, cashCents, cardCents, incident,
            lanes: (Object.keys(LANE_LABELS) as DemoLaneId[]).map((id) => ({ id, label: LANE_LABELS[id], count: laneQueues[id].length, capacity: LANE_CAPACITY })),
            cashier: cashier.state === "caja" ? "En pedidos TPV" : cashier.state === "entregando" ? "Entregando pedido" : cashier.state === "montaBandeja" ? "Montando bandeja en dispensador" : cashier.state === "arqueo" ? "Haciendo arqueo" : cashier.state.includes("descanso") || cashier.state.includes("Descanso") ? "De descanso" : "Va / vuelve de recogida",
            stations: (["parrilla", "montaje", "fritos"] as DemoStation[]).map((station) => {
              const worker = workers.find((w) => w.role === station)!;
              return {
                station,
                queued: actors.reduce((sum, a) => sum + a.tasks.filter((t) => t.station === station && t.state === "cola").length, 0),
                working: worker.state === "trabajando" && worker.actor ? worker.actor.order!.code
                  : worker.state === "montando" && worker.actor ? `Montando ${worker.actor.order!.code}` : "Libre",
              };
            }),
            orders: visible.map((a) => {
              const remaining = remainingFor(a);
              return {
                code: a.order!.code,
                detail: a.order!.items.map((i) => i.name).join(" + "),
                totalCents: a.order!.totalCents,
                status: a.status,
                remaining,
                progress: a.status === "listo" || a.status === "entregado" ? 1 : Math.max(0, Math.min(1, 1 - remaining / a.order!.cookSeconds)),
                tasks: a.tasks.map((t) => ({ station: t.station, label: t.label, remaining: t.remaining, state: t.state })),
                boxes: a.boxes.map((box) => `${boxLabelText(a.order!.code, box)} · ${box.state === "carril" ? `carril ${LANE_LABELS[box.lane]}` : box.state}`),
              };
            }),
          });
        }
      }

      const mode = controlsRef.current.cameraMode;
      if (mode === "auto") {
        const angle = elapsed * 0.008 + 0.7;
        desiredCamera.set(Math.sin(angle) * 20, 12.5, Math.cos(angle) * 20);
        lookAt.lerp(new THREE.Vector3(0, 0.8, -0.6), 0.04);
      } else if (mode === "quiosco") {
        desiredCamera.set(-10.5, 6.5, 9.5); lookAt.lerp(new THREE.Vector3(-5.6, 1, 0.8), 0.05);
      } else if (mode === "cocina") {
        desiredCamera.set(3.5, 6.5, 4.5); lookAt.lerp(new THREE.Vector3(-2.2, 1.4, -5.2), 0.05);
      } else if (mode === "recogida") {
        desiredCamera.set(2.8, 5.2, 5.8); lookAt.lerp(new THREE.Vector3(2.6, 1.8, -4.6), 0.05);
      } else {
        desiredCamera.set(Math.sin(yaw) * Math.cos(pitch) * distance, Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
        lookAt.lerp(new THREE.Vector3(0, 0.8, -0.6), 0.05);
      }
      camera.position.lerp(desiredCamera, mode === "auto" ? 0.025 : 0.055);
      camera.lookAt(lookAt);
      renderer.render(scene, camera);
    };
    drawMonitors();
    tick();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("wheel", wheel);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
          object.geometry?.dispose?.();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
        }
      });
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <section className="demo3d">
      <div ref={mountRef} className="demo3d-canvas" aria-label="Simulación 3D del restaurante KANTADO" />
      <header className="demo3d-header">
        <div>
          <strong>KANTADO 3D</strong>
          <span>Tiempos reales de restaurante · datos inventados</span>
        </div>
        <a href="/">Salir</a>
      </header>
      <aside className="demo3d-panel">
        <div className="demo3d-stats">
          <div><span>Ventas</span><strong>{formatEuro(panel.salesCents)}</strong></div>
          <div><span>Entregados</span><strong>{panel.served}</strong></div>
          <div><span>En marcha</span><strong>{panel.active}</strong></div>
          <div><span>Espera media</span><strong>{panel.averageSeconds ? formatClock(panel.averageSeconds) : "—"}</strong></div>
        </div>
        {panel.readyCodes.length > 0 && (
          <p className="demo3d-ready">LISTO · ACÉRCATE: {panel.readyCodes.join(" · ")}</p>
        )}
        <p className="demo3d-event">{panel.event}</p>
        <div className="demo3d-stations">
          {panel.stations.map((station) => (
            <span key={station.station}>
              {stationLabel(station.station)}: {station.working}{station.queued ? ` · ${station.queued} en cola` : ""}
            </span>
          ))}
          <span>Equipo fichado 5/5</span>
          <span>Pedidos TPV: {panel.cashier}</span>
          <span>Sala/limpieza: {panel.cleaner}</span>
          <span>Mesas: {panel.tablesTotal - panel.tablesFree - panel.tablesDirty} ocupadas · {panel.tablesFree} libres · {panel.tablesDirty} sucias</span>
          <span>{panel.temps}</span>
          <span>Aceite fritos: {panel.oilQuality}%</span>
          <span>Caja efectivo {formatEuro(panel.cashCents)} · tarjeta/online {formatEuro(panel.cardCents)}</span>
          <span>Mermas {panel.wasteKg.toFixed(2).replace(".", ",")} kg</span>
          <span>{panel.incident}</span>
        </div>
        <div className="demo3d-supplies" aria-label="Stock e ingredientes">
          <strong>Ingredientes y suministros</strong>
          <div>
            {panel.supplies.map((supply) => (
              <span key={supply.id} className={supply.low ? "low" : ""}>
                {supply.label}: {supply.station} en puesto · {supply.warehouse} almacén{supply.low ? " · REPONER" : ""}
              </span>
            ))}
          </div>
        </div>
        <div className="demo3d-lanes" aria-label="Dispensador con carriles">
          <strong>Dispensador · carriles</strong>
          <div>
            {panel.lanes.map((lane) => (
              <span key={lane.id} className={lane.count >= lane.capacity ? "full" : lane.count === 0 ? "empty" : ""}>
                {lane.label}: {lane.count}/{lane.capacity}{lane.count >= lane.capacity ? " LLENO" : lane.count === 0 ? " vacío" : ""}
              </span>
            ))}
          </div>
        </div>
        <div className="demo3d-bins" aria-label="Cubos de basura">
          {(Object.keys(panel.bins) as DemoBinId[]).map((id) => (
            <div key={id}>
              <span>{BIN_LABELS[id]} {panel.bins[id]}%</span>
              <i><b className={id} style={{ width: `${panel.bins[id]}%` }} /></i>
            </div>
          ))}
        </div>
        <div className="demo3d-orders">
          {panel.orders.length === 0 && <p>Esperando el primer pedido…</p>}
          {panel.orders.map((order) => (
            <article key={order.code}>
              <div><strong>{order.code}</strong><span>{order.remaining ? `quedan ${formatClock(order.remaining)}` : formatEuro(order.totalCents)}</span></div>
              <p>{order.detail}</p>
              <div className="demo3d-progress"><i style={{ width: `${Math.round(order.progress * 100)}%` }} /></div>
              <small>{orderStatusLabel(order.status)}</small>
              <div className="demo3d-boxes">
                {order.boxes.map((box) => <span key={box}>{box}</span>)}
              </div>
              <div className="demo3d-tasks">
                {order.tasks.map((task) => (
                  <span key={task.station} className={task.state}>
                    {stationLabel(task.station)} {task.state === "hecha" ? "✓" : formatClock(task.remaining)}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
        <div className="demo3d-controls">
          <button type="button" onClick={() => setPaused((value) => !value)}>{paused ? "Seguir" : "Pausa"}</button>
          <button type="button" onClick={() => controlsRef.current.spawn()}>Nuevo cliente</button>
          {[1, 10, 30].map((value) => (
            <button key={value} type="button" className={speed === value ? "active" : ""} onClick={() => setSpeed(value)}>{value}×</button>
          ))}
        </div>
        <p className="demo3d-help">Velocidad {speed}×: 1 segundo tuyo = {speed} segundos del restaurante. A 1×, la hamburguesa tarda 3:30 de verdad.</p>
        <div className="demo3d-controls cameras">
          {([["auto", "Cámara auto"], ["general", "General"], ["quiosco", "Quiosco"], ["cocina", "Cocina"], ["recogida", "Recogida"]] as [CameraMode, string][]).map(([mode, label]) => (
            <button key={mode} type="button" className={cameraMode === mode ? "active" : ""} onClick={() => setCameraMode(mode)}>{label}</button>
          ))}
        </div>
        <p className="demo3d-help">Arrastra para girar. Rueda para acercar.</p>
      </aside>
    </section>
  );
}
