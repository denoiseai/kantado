"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ASSEMBLY_SECONDS, DRINK_FILL_SECONDS, createRandomOrder, formatClock, formatEuro,
  orderStatusLabel, stationLabel, type DemoOrder, type DemoStation,
} from "@/lib/demo3d";

type CameraMode = "auto" | "general" | "quiosco" | "cocina" | "recogida";
type OrderStatus = "pidiendo" | "recibido" | "cocinando" | "montando" | "listo" | "entregado";
type TaskState = "cola" | "haciendo" | "hecha";
type KitchenTask = { station: DemoStation; label: string; total: number; remaining: number; state: TaskState };
type PanelOrder = {
  code: string; detail: string; totalCents: number; status: OrderStatus; progress: number;
  remaining: number; tasks: { station: DemoStation; label: string; remaining: number; state: TaskState }[];
};
type PanelState = {
  salesCents: number; served: number; active: number; averageSeconds: number;
  orders: PanelOrder[]; readyCodes: string[]; event: string; cashier: string; tablesFree: number; tablesTotal: number;
  stations: { station: DemoStation; queued: number; working: string }[];
};

type Person = ReturnType<typeof makePerson>;
type Actor = Person & {
  id: number;
  channel: "quiosco" | "caja";
  phase: "entra" | "cola" | "pide" | "bebidas" | "espera" | "recoge" | "come" | "sale";
  path: THREE.Vector3[];
  timer: number;
  bornAt: number;
  order?: DemoOrder;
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
  role: DemoStation | "caja";
  name: string;
  home: THREE.Vector3;
  path: THREE.Vector3[];
  state: string;
  timer: number;
  actor?: Actor;
  task?: KitchenTask;
  idleTimer: number;
  idleFlip: boolean;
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
  const label = textSprite("", 0.62, "#ffffff", "#21160a");
  label.position.y = 2.45; label.visible = false; group.add(label);
  return { group, body, leftArm, rightArm, leftLeg, rightLeg, tray, carry, cup, label };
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
      box(root, [0.48, 0.12, 0.48], [x + dx, 0.48, z + dz], 0xf59e0b);
      box(root, [0.48, 0.62, 0.1], [x + dx, 0.82, z + dz + (dz < 0 ? -0.2 : dz > 0 ? 0.2 : 0)], 0xb45309);
    });
  });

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

    // Papelera / bandejas junto a la salida de mesas
    box(scene, [0.8, 1.05, 0.65], [0.2, 0.53, 5.85], 0x475569);
    box(scene, [0.62, 0.1, 0.45], [0.2, 1.1, 5.85], 0x111827);
    const trashSign = textSprite("BANDEJAS", 0.62, "#475569");
    trashSign.position.set(0.2, 1.65, 5.85); scene.add(trashSign);

    const passTrays = Array.from({ length: 5 }, (_, i) => {
      const tray = new THREE.Group();
      tray.position.set(1.75 + i * 0.55, 1.22, -3.55);
      box(tray, [0.48, 0.04, 0.36], [0, 0, 0], 0xb45309);
      cylinder(tray, 0.13, 0.12, [-0.1, 0.08, 0], 0xfacc15);
      tray.visible = false; scene.add(tray); return tray;
    });

    const workerDefs: { role: Worker["role"]; name: string; home: THREE.Vector3; color: number }[] = [
      { role: "parrilla", name: "Parrilla", home: new THREE.Vector3(STATION_X.parrilla, 0, -5.5), color: 0x991b1b },
      { role: "montaje", name: "Montaje hamburguesas", home: new THREE.Vector3(STATION_X.montaje, 0, -5.5), color: 0xdc2626 },
      { role: "fritos", name: "Fritos", home: new THREE.Vector3(STATION_X.fritos, 0, -5.5), color: 0xea580c },
      { role: "caja", name: "Pedidos TPV", home: CAJA_HOME.clone(), color: 0x2563eb },
    ];
    const workers: Worker[] = workerDefs.map((def) => {
      const person = makePerson(def.color, true);
      person.group.position.copy(def.home);
      setLabel(person.label, def.name, "#ffffff", "#21160a");
      scene.add(person.group);
      return { ...person, ...def, path: [], state: "libre", timer: 0, idleTimer: 20 + Math.random() * 30, idleFlip: false };
    });
    const cashier = workers[3];

    let sequence = 0;
    let salesCents = 0;
    let served = 0;
    let waitTotal = 0;
    let event = "Equipo fichado: TPV, parrilla, montaje y fritos · abriendo";
    let elapsed = 0;
    let spawnTimer = 35; // primero el equipo en su estación, luego la clientela
    let panelTimer = 0;
    let monitorTimer = 0;
    const actors: Actor[] = [];
    const tableTakenBy = new Map<number, number>(); // mesa -> cliente
    const tableTrays = TABLES.map(([x, z]) => {
      const tray = new THREE.Group(); tray.position.set(x, 0.9, z + 0.28);
      box(tray, [0.62, 0.04, 0.42], [0, 0, 0], 0xb45309);
      cylinder(tray, 0.14, 0.12, [-0.13, 0.08, 0], 0xfacc15);
      cylinder(tray, 0.08, 0.24, [0.17, 0.13, 0], 0xdc2626);
      tray.visible = false; scene.add(tray); return tray;
    });

    const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    const setPath = (mover: { path: THREE.Vector3[] }, points: THREE.Vector3[]) => { mover.path = points.map((p) => p.clone()); };
    const atPathEnd = (mover: { group: THREE.Group; path: THREE.Vector3[] }) => mover.path.length === 0;

    const spawnCustomer = () => {
      if (actors.filter((a) => a.phase !== "sale").length >= 10) return;
      sequence += 1;
      const person = makePerson(COLORS[(sequence - 1) % COLORS.length]);
      person.group.position.set(-6.2 + (Math.random() - 0.5) * 0.8, 0, 6.5);
      scene.add(person.group);
      actors.push({
        id: sequence, ...person,
        channel: Math.random() < 0.28 ? "caja" : "quiosco",
        phase: "entra", path: [], timer: 0, bornAt: elapsed,
        tasks: [], status: "pidiendo", assemblyRemaining: ASSEMBLY_SECONDS,
        waitSpot: WAIT_SPOTS[(sequence - 1) % WAIT_SPOTS.length].clone(),
        eatAtTable: Math.random() < 0.82,
      });
      event = "Ha entrado un cliente";
    };
    controlsRef.current.spawn = spawnCustomer;
    // Sin clientes al cargar: los 4 empleados ya están fichados en TPV, parrilla, montaje y fritos.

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
      person.leftLeg.rotation.x = seated ? -1.25 : moving ? swing : 0;
      person.rightLeg.rotation.x = seated ? -1.25 : moving ? -swing : 0;
      const holding = person.tray.visible || person.carry.visible;
      person.leftArm.rotation.x = seated ? -0.75 + Math.sin(time * 0.5 + offset) * 0.25 : holding ? -1.12 : person.cup.visible ? -0.55 : -swing * 0.75;
      person.rightArm.rotation.x = seated ? -0.95 + Math.sin(time * 0.65 + offset) * 0.35 : holding ? -1.12 : working ? -0.95 + swing : person.cup.visible ? -0.8 : swing * 0.75;
      person.body.position.y = seated ? -0.38 : moving ? Math.abs(Math.sin(time * 0.9 + offset)) * 0.07 : Math.sin(time * 0.22 + offset) * 0.025;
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
        ctx.fillStyle = "#93c5fd"; ctx.fillText(`TPV ${cashier.state === "caja" ? "en caja" : "entregando"}`, 760, 108);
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
          const detail = actor.order!.items.map((item) => item.name.replace(" autoservicio", "")).join(" + ");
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

    const placeOrder = (actor: Actor) => {
      actor.order = createRandomOrder(actor.id);
      actor.tasks = actor.order.tasks.map((task) => ({ ...task, total: task.seconds, remaining: task.seconds, state: "cola" as TaskState }));
      actor.status = "recibido";
      salesCents += actor.order.totalCents;
      setLabel(actor.label, actor.order.code, "#ffffff", "#21160a");
      event = `${actor.order.code} en cocina · listo en unos ${formatClock(actor.order.cookSeconds)}`;
      if (actor.order.includesDrink) {
        actor.phase = "bebidas"; actor.timer = 0;
        const drinkIndex = actors.filter((a) => a.phase === "bebidas" && a.id < actor.id).length;
        setPath(actor, [v(actor.group.position.x, -1.85), v(7.45, -1.85), v(7.45, -0.9 + drinkIndex * 0.9)]);
      } else {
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
        if (spawnTimer <= 0) { spawnCustomer(); spawnTimer = 50 + Math.random() * 45; }

        // Colas de quiosco y caja
        const kioskQueue = actors.filter((a) => a.channel === "quiosco" && ["entra", "cola", "pide"].includes(a.phase));
        kioskQueue.forEach((actor, index) => {
          const spot = v(index % 2 === 0 ? -6.8 : -4.9, 2.2 + Math.floor(index / 2) * 0.95);
          const key = `q${spot.x},${spot.z}`;
          if (actor.phase !== "pide" && actor.routeKey !== key) { actor.routeKey = key; setPath(actor, [v(-6.2, 4.6), v(spot.x, 3.4), spot]); }
          if (index < 2 && actor.group.position.distanceTo(spot) < 0.22 && actor.phase !== "pide") {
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
          if (actor.channel === "caja" && cashier.state !== "caja") continue;
          actor.timer += dt;
          if (actor.timer >= (actor.channel === "caja" ? 55 : 40)) placeOrder(actor);
        }

        // Trabajadores de cocina: coger tarea de su estación, hacerla, llevarla a montaje
        for (const worker of workers) {
          if (worker.role === "caja") continue;
          const station = worker.role;
          if (worker.state === "libre") {
            const nextActor = actors.find((a) => a.tasks.some((t) => t.station === station && t.state === "cola")
              && (station !== "montaje" || !a.tasks.some((t) => t.station === "parrilla" && t.state !== "hecha")));
            const assemblyActor = station === "montaje"
              ? actors.find((a) => a.status === "cocinando" && a.tasks.every((t) => t.state === "hecha"))
              : undefined;
            if (assemblyActor) {
              worker.actor = assemblyActor; worker.state = "aMontaje";
              assemblyActor.status = "montando";
              setPath(worker, [v(ASSEMBLY.x, -5.5)]);
              event = `Montando bandeja ${assemblyActor.order?.code}`;
            } else if (nextActor) {
              worker.actor = nextActor;
              worker.task = nextActor.tasks.find((t) => t.station === station && t.state === "cola");
              worker.task!.state = "haciendo";
              if (nextActor.status === "recibido") nextActor.status = "cocinando";
              worker.state = "aEstacion";
              setPath(worker, [v(STATION_X[station], -5.5)]);
              event = `${stationLabel(station)}: ${worker.task!.label} (${nextActor.order?.code})`;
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
              worker.carry.visible = true;
              worker.state = "aMontajeDejar";
              setPath(worker, [v(ASSEMBLY.x - 0.55, -5.5)]);
              event = `${stationLabel(station)} termina ${worker.actor.order?.code} y lo lleva a montaje`;
            }
          } else if (worker.state === "aMontajeDejar" && atPathEnd(worker)) {
            worker.timer += dt;
            if (worker.timer > 6) {
              worker.timer = 0; worker.carry.visible = false;
              worker.actor = undefined; worker.task = undefined; worker.state = "libre";
            }
          } else if (worker.state === "aMontaje" && atPathEnd(worker)) {
            worker.state = "montando"; worker.group.rotation.y = 0;
          } else if (worker.state === "montando" && worker.actor) {
            worker.group.rotation.y = 0;
            worker.actor.assemblyRemaining -= dt;
            if (worker.actor.assemblyRemaining <= 0) {
              worker.actor.status = "listo";
              worker.tray.visible = true;
              worker.state = "aPase";
              setPath(worker, [PASS_BEHIND]);
              setLabel(worker.actor.label, worker.actor.order!.code, "#16a34a");
              event = `${worker.actor.order!.code} LISTO en el monitor · el cliente se acerca`;
            }
          } else if (worker.state === "aPase" && atPathEnd(worker)) {
            worker.timer += dt;
            if (worker.timer > 5) {
              worker.timer = 0; worker.tray.visible = false;
              worker.actor = undefined; worker.state = "libre";
            }
          } else if (worker.state === "reposicion" && atPathEnd(worker)) {
            worker.state = "libre";
          }
        }

        // Cajero: atiende caja y, cuando hay listo, va a por la bandeja y entrega
        {
          const readyActor = actors.find((a) => a.status === "listo");
          const servingCaja = cajaQueue.some((a) => a.phase === "pide");
          if (cashier.state === "caja") {
            cashier.group.rotation.y = 0;
            if (readyActor && !servingCaja) {
              cashier.actor = readyActor; cashier.state = "aPase";
              setPath(cashier, [v(4.85, -4.8), v(4.85, -5.05), v(3.35, -5.05)]);
              event = `Pedidos TPV va a por la bandeja ${readyActor.order?.code}`;
            }
          } else if (cashier.state === "aPase" && atPathEnd(cashier)) {
            cashier.timer += dt;
            if (cashier.timer > 5) {
              cashier.timer = 0; cashier.tray.visible = true; cashier.state = "aEntregar";
              setPath(cashier, [v(4.85, -5.05), v(4.85, -2.3), v(3.55, -2.3)]);
            }
          } else if (cashier.state === "aEntregar" && atPathEnd(cashier)) {
            cashier.state = "entregando"; cashier.timer = 0;
          } else if (cashier.state === "entregando" && cashier.actor) {
            const customer = cashier.actor;
            cashier.group.rotation.y = -Math.PI / 2;
            if (customer.phase === "recoge" && customer.group.position.distanceTo(v(2.8, -2.3)) < 1.15) {
              cashier.timer += dt;
              if (cashier.timer > 8) {
                cashier.tray.visible = false;
                customer.tray.visible = true; customer.cup.visible = false;
                customer.label.visible = false;
                customer.status = "entregado"; customer.deliveredAt = elapsed;
                served += 1; waitTotal += elapsed - customer.bornAt;
                event = `${customer.order?.code} entregado en pedidos TPV`;
                // Comer en restaurante si hay mesa; si no, espera o se lo lleva
                const freeTable = TABLES.findIndex((_, i) => !tableTakenBy.has(i));
                const waitingForTable = actors.filter((a) => a.phase === "espera" && a.status === "entregado").length;
                if (customer.eatAtTable && freeTable >= 0) {
                  tableTakenBy.set(freeTable, customer.id);
                  const [tx, tz] = TABLES[freeTable];
                  customer.seat = v(tx, tz + 0.95);
                  customer.phase = "come"; customer.timer = 0;
                  setPath(customer, [v(4.85, -1.85), v(5.9, -1.85), v(5.9, tz + 1.55), v(tx, tz + 1.55), customer.seat]);
                  event = `${customer.order?.code} se sienta a comer · mesas libres ${TABLES.length - tableTakenBy.size}`;
                } else if (customer.eatAtTable && waitingForTable < 2) {
                  customer.phase = "espera"; customer.timer = 0;
                  setPath(customer, [v(3.6, -1.2), customer.waitSpot]);
                  event = `Mesas llenas: ${customer.order?.code} espera mesa con la bandeja`;
                } else {
                  customer.phase = "sale";
                  setPath(customer, [v(0, -1.85), v(-3.6, -1.85), v(-3.6, 4.6), v(-6.2, 4.6), v(-6.2, 6.7)]);
                  event = `${customer.order?.code} se lo lleva para fuera`;
                }
                cashier.actor = undefined; cashier.state = "vuelveCaja";
                setPath(cashier, [v(4.85, -2.3), v(4.85, -4.8), CAJA_HOME]);
              }
            }
          } else if (cashier.state === "vuelveCaja" && atPathEnd(cashier)) {
            cashier.state = "caja";
            event = "Pedidos TPV: de vuelta en caja";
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
              actor.timer += dt;
              if (actor.timer >= DRINK_FILL_SECONDS) {
                actor.timer = 0;
                if (actor.status === "listo") {
                  actor.phase = "recoge";
                  const index = actors.filter((a) => a.phase === "recoge").length;
                  setPath(actor, [v(7.45, -1.85), v(PICKUP_SPOTS[Math.min(index, 2)].x, -1.85), PICKUP_SPOTS[Math.min(index, 2)]]);
                } else {
                  actor.phase = "espera";
                  setPath(actor, [v(7.45, -1.85), v(actor.waitSpot.x, -1.2), actor.waitSpot]);
                }
                event = `${actor.order?.code} se ha puesto la bebida`;
              }
            }
          } else if (actor.phase === "espera" && actor.status === "listo") {
            actor.phase = "recoge";
            const index = actors.filter((a) => a.phase === "recoge" && a.id !== actor.id).length;
            const spot = PICKUP_SPOTS[Math.min(index, 2)];
            setPath(actor, [v(actor.group.position.x, -1.85), v(spot.x, -1.85), spot]);
          } else if (actor.phase === "espera" && actor.status === "entregado") {
            // Esperando mesa con la bandeja
            const freeTable = TABLES.findIndex((_, i) => !tableTakenBy.has(i));
            actor.timer += dt;
            if (freeTable >= 0) {
              tableTakenBy.set(freeTable, actor.id);
              const [tx, tz] = TABLES[freeTable];
              actor.seat = v(tx, tz + 0.95);
              actor.phase = "come"; actor.timer = 0;
              setPath(actor, [v(3.9, -0.6), v(5.9, -0.6), v(5.9, tz + 1.55), v(tx, tz + 1.55), actor.seat]);
              event = `${actor.order?.code} ya tiene mesa y se sienta`;
            } else if (actor.timer > 240) {
              actor.phase = "sale";
              setPath(actor, [v(-6.2, 4.6), v(-6.2, 6.7)]);
              event = `${actor.order?.code} se cansa de esperar mesa y se lo lleva`;
            }
          } else if (actor.phase === "come") {
            if (actor.seat && actor.group.position.distanceTo(actor.seat) < 0.16 && atPathEnd(actor)) {
              seated = true;
              actor.group.rotation.y = Math.PI;
              actor.tray.visible = false;
              const tableIndex = [...tableTakenBy.entries()].find(([, id]) => id === actor.id)?.[0];
              if (tableIndex !== undefined) tableTrays[tableIndex].visible = true;
              actor.timer += dt;
              if (actor.timer >= 480) {
                actor.timer = 0;
                actor.phase = "sale";
                actor.tray.visible = true;
                if (tableIndex !== undefined) { tableTrays[tableIndex].visible = false; tableTakenBy.delete(tableIndex); }
                setPath(actor, [v(actor.group.position.x, 5.2), v(0.2, 5.2), v(0.2, 5.35)]);
                event = `${actor.order?.code} termina de comer y recoge su bandeja`;
              }
            }
          } else if (actor.phase === "sale" && actor.tray.visible && actor.group.position.distanceTo(v(0.2, 5.35)) < 0.25 && atPathEnd(actor)) {
            actor.timer += dt;
            actor.group.rotation.y = 0;
            if (actor.timer > 7) {
              actor.timer = 0; actor.tray.visible = false;
              setPath(actor, [v(-6.2, 5.2), v(-6.2, 6.7)]);
              event = "Bandeja en su sitio y cliente sale";
            }
          }
          if (actor.phase !== "pide" && !seated) {
            moving = followPath(actor, dt, actor.tray.visible ? 1.12 : 1.35);
          }
          animatePerson(actor, moving, actor.phase === "pide" || actor.phase === "bebidas", elapsed, actor.id * 1.7, seated);
        }
        for (const worker of workers) {
          const moving = followPath(worker, dt, worker.tray.visible || worker.carry.visible ? 1.12 : 1.28);
          const working = ["trabajando", "montando", "caja", "entregando"].includes(worker.state);
          animatePerson(worker, moving, working && !moving, elapsed, worker.home.x * 2.1);
        }
        for (let i = actors.length - 1; i >= 0; i--) {
          const actor = actors[i];
          if (actor.phase === "sale" && !actor.tray.visible && actor.group.position.z > 6.45) {
            scene.remove(actor.group); actors.splice(i, 1);
          }
        }
        const ready = actors.filter((a) => a.status === "listo");
        passTrays.forEach((tray, i) => { tray.visible = i < ready.length && !cashier.tray.visible; });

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
            tablesFree: TABLES.length - tableTakenBy.size, tablesTotal: TABLES.length,
            cashier: cashier.state === "caja" ? "En pedidos TPV" : cashier.state === "entregando" ? "Entregando pedido" : "Va / vuelve de recogida",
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
          <span>Equipo fichado 4/4</span>
          <span>Pedidos TPV: {panel.cashier}</span>
          <span>Mesas: {panel.tablesTotal - panel.tablesFree} ocupadas · {panel.tablesFree} libres</span>
        </div>
        <div className="demo3d-orders">
          {panel.orders.length === 0 && <p>Esperando el primer pedido…</p>}
          {panel.orders.map((order) => (
            <article key={order.code}>
              <div><strong>{order.code}</strong><span>{order.remaining ? `quedan ${formatClock(order.remaining)}` : formatEuro(order.totalCents)}</span></div>
              <p>{order.detail}</p>
              <div className="demo3d-progress"><i style={{ width: `${Math.round(order.progress * 100)}%` }} /></div>
              <small>{orderStatusLabel(order.status)}</small>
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
