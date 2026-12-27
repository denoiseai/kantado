"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createRandomOrder, formatEuro, orderStatusLabel, type DemoOrder } from "@/lib/demo3d";

type CameraMode = "auto" | "general" | "quiosco" | "cocina";
type OrderStatus = "pidiendo" | "recibido" | "cocinando" | "listo" | "entregado";
type PanelOrder = { code: string; detail: string; totalCents: number; status: OrderStatus; progress: number };
type PanelState = {
  salesCents: number;
  served: number;
  active: number;
  averageSeconds: number;
  orders: PanelOrder[];
  event: string;
};

type Actor = {
  id: number;
  group: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  tray: THREE.Group;
  label: THREE.Sprite;
  phase: "entra" | "cola" | "pide" | "espera" | "recoge" | "come" | "sale";
  target: THREE.Vector3;
  timer: number;
  bornAt: number;
  order?: DemoOrder;
  status: OrderStatus;
  cookProgress: number;
  waitSpot: THREE.Vector3;
  eatAtTable: boolean;
};

const COLORS = [0x2563eb, 0xdc2626, 0x16a34a, 0x9333ea, 0xea580c, 0x0891b2, 0xdb2777, 0x65a30d];
const WAIT_SPOTS = [
  new THREE.Vector3(-2.8, 0, 2.8), new THREE.Vector3(-1.2, 0, 3.4),
  new THREE.Vector3(0.4, 0, 2.7), new THREE.Vector3(2.0, 0, 3.5),
  new THREE.Vector3(4.8, 0, 2.4), new THREE.Vector3(6.4, 0, 3.4),
  new THREE.Vector3(5.4, 0, 0.8), new THREE.Vector3(7.0, 0, 1.2),
];

function material(color: number, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function box(parent: THREE.Object3D, size: [number, number, number], pos: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color));
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent: THREE.Object3D, radius: number, height: number, pos: [number, number, number], color: number) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 20), material(color));
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function textSprite(text: string, scale = 1, background = "#21160a", foreground = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(8, 18, 496, 92, 28);
  ctx.fill();
  ctx.fillStyle = foreground;
  ctx.font = "800 52px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(2.2 * scale, 0.55 * scale, 1);
  return sprite;
}

function makePerson(color: number, staff = false) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 5, 12), material(color));
  torso.position.y = 1.05;
  torso.castShadow = true;
  body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), material(0xf2c49b));
  head.position.y = 1.78;
  head.castShadow = true;
  body.add(head);
  if (staff) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.16, 20), material(0xf59e0b));
    cap.position.y = 2.0;
    body.add(cap);
    box(body, [0.42, 0.55, 0.04], [0, 1.02, 0.29], 0xffffff);
  }
  const limb = (x: number, y: number, length: number, limbColor: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, length, 4, 8), material(limbColor));
    mesh.position.y = -length / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    body.add(pivot);
    return pivot as unknown as THREE.Mesh;
  };
  const leftArm = limb(-0.38, 1.32, 0.48, color);
  const rightArm = limb(0.38, 1.32, 0.48, color);
  const leftLeg = limb(-0.16, 0.68, 0.48, 0x334155);
  const rightLeg = limb(0.16, 0.68, 0.48, 0x334155);
  const tray = new THREE.Group();
  tray.position.set(0, 1.18, 0.48);
  box(tray, [0.72, 0.05, 0.48], [0, 0, 0], 0xb45309);
  cylinder(tray, 0.16, 0.14, [-0.16, 0.1, 0], 0xfacc15);
  cylinder(tray, 0.1, 0.28, [0.2, 0.16, 0], 0xdc2626);
  tray.visible = false;
  body.add(tray);
  const label = textSprite("", 0.62, "#ffffff", "#21160a");
  label.position.y = 2.45;
  label.visible = false;
  group.add(label);
  return { group, body, leftArm, rightArm, leftLeg, rightLeg, tray, label };
}

function buildRestaurant(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(19, 0.18, 13), material(0xf3dfbd));
  floor.position.y = -0.09;
  floor.receiveShadow = true;
  root.add(floor);
  for (let x = -8; x <= 8; x += 2) box(root, [0.035, 0.012, 12.6], [x, 0.012, 0], 0xe7c99b);
  for (let z = -5; z <= 5; z += 2) box(root, [18.6, 0.012, 0.035], [0, 0.014, z], 0xe7c99b);
  box(root, [19, 3.4, 0.25], [0, 1.7, -6.35], 0xfff3d6);
  box(root, [0.25, 3.4, 13], [-9.35, 1.7, 0], 0xffe4b5);
  box(root, [19, 0.45, 0.35], [0, 3.25, -6.25], 0xb45309);
  const sign = textSprite("KANTADO", 1.55, "#21160a", "#fbbf24");
  sign.position.set(0, 3.15, -6.05);
  root.add(sign);

  // Cocina y pase
  box(root, [11.5, 1.05, 1.15], [-1.2, 0.55, -4.55], 0x475569);
  box(root, [11.7, 0.14, 1.3], [-1.2, 1.14, -4.55], 0xe2e8f0);
  box(root, [2.2, 0.16, 0.9], [-5.2, 1.28, -4.55], 0x1f2937);
  for (let i = 0; i < 4; i++) cylinder(root, 0.22, 0.06, [-5.85 + i * 0.45, 1.4, -4.55], 0xf97316);
  box(root, [1.8, 0.65, 0.85], [-2.6, 1.52, -4.65], 0x94a3b8);
  box(root, [1.45, 0.12, 0.62], [-2.6, 1.9, -4.65], 0xfacc15);
  box(root, [2.6, 0.75, 0.8], [0.4, 1.58, -4.8], 0xffffff);
  box(root, [2.3, 0.48, 0.08], [0.4, 1.62, -4.35], 0x7dd3fc);
  const kitchenSign = textSprite("COCINA", 0.9, "#b45309");
  kitchenSign.position.set(-3.8, 2.65, -5.95);
  root.add(kitchenSign);
  const passSign = textSprite("RECOGIDA", 0.9, "#16a34a");
  passSign.position.set(2.8, 2.65, -5.95);
  root.add(passSign);
  box(root, [3.2, 1.02, 1.05], [2.8, 0.52, -3.55], 0x92400e);
  box(root, [3.35, 0.13, 1.18], [2.8, 1.1, -3.55], 0xfde68a);

  // TPV / caja
  box(root, [2.5, 1.05, 1.0], [6.6, 0.54, -3.7], 0x78350f);
  box(root, [0.85, 0.62, 0.08], [6.35, 1.48, -3.75], 0x111827);
  box(root, [0.68, 0.45, 0.035], [6.35, 1.48, -3.69], 0x38bdf8);
  box(root, [0.34, 0.48, 0.22], [7.25, 1.3, -3.65], 0x1f2937);
  const tpvSign = textSprite("TPV · CAJA", 0.82, "#21160a", "#fbbf24");
  tpvSign.position.set(6.6, 2.45, -4.15);
  root.add(tpvSign);

  // Quioscos
  [-6.8, -4.9].forEach((x) => {
    box(root, [0.85, 1.75, 0.55], [x, 0.88, 1.1], 0x21160a);
    const screen = box(root, [0.68, 1.05, 0.05], [x, 1.22, 1.4], 0x38bdf8);
    screen.rotation.x = -0.08;
    box(root, [0.52, 0.18, 0.04], [x, 1.55, 1.44], 0xf59e0b);
    box(root, [0.52, 0.13, 0.04], [x, 1.28, 1.44], 0xffffff);
    box(root, [0.52, 0.13, 0.04], [x, 1.05, 1.44], 0xffffff);
  });
  const kioskSign = textSprite("QUIOSCO", 0.9, "#2563eb");
  kioskSign.position.set(-5.85, 2.45, 1.1);
  root.add(kioskSign);

  // Mesas
  [[4.7, 1.1], [7.0, 1.0], [4.8, 3.8], [7.1, 3.8], [1.8, 4.7]].forEach(([x, z]) => {
    cylinder(root, 0.72, 0.12, [x, 0.78, z], 0xffffff);
    cylinder(root, 0.09, 0.75, [x, 0.38, z], 0x92400e);
    [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]].forEach(([dx, dz]) => {
      box(root, [0.48, 0.12, 0.48], [x + dx, 0.48, z + dz], 0xf59e0b);
      box(root, [0.48, 0.62, 0.1], [x + dx, 0.82, z + dz + (dz < 0 ? -0.2 : dz > 0 ? 0.2 : 0)], 0xb45309);
    });
  });

  // Entrada y plantas
  box(root, [3.2, 0.08, 0.7], [-6.2, 0.05, 6.05], 0x16a34a);
  const entry = textSprite("ENTRADA", 0.8, "#16a34a");
  entry.position.set(-6.2, 1.0, 6.15);
  root.add(entry);
  [[-8.5, 5.4], [8.5, 5.4], [8.5, -5.5]].forEach(([x, z]) => {
    cylinder(root, 0.34, 0.55, [x, 0.28, z], 0xb45309);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), material(0x22c55e));
    leaves.position.set(x, 1.05, z);
    leaves.castShadow = true;
    root.add(leaves);
  });
  return root;
}

export default function Demo3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cameraMode, setCameraMode] = useState<CameraMode>("auto");
  const [panel, setPanel] = useState<PanelState>({ salesCents: 0, served: 0, active: 0, averageSeconds: 0, orders: [], event: "Abriendo el restaurante…" });
  const controlsRef = useRef({ paused, speed, cameraMode, spawn: () => {} });
  controlsRef.current.paused = paused;
  controlsRef.current.speed = speed;
  controlsRef.current.cameraMode = cameraMode;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbfe3ff);
    scene.fog = new THREE.Fog(0xbfe3ff, 24, 42);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    camera.position.set(13, 11, 15);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a45, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 3.2);
    sun.position.set(8, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    scene.add(sun);
    buildRestaurant(scene);

    const staffDefs = [
      { name: "Plancha", pos: new THREE.Vector3(-5.2, 0, -5.45), color: 0xdc2626 },
      { name: "Fritura", pos: new THREE.Vector3(-2.6, 0, -5.45), color: 0xea580c },
      { name: "Pase", pos: new THREE.Vector3(1.0, 0, -5.0), color: 0x16a34a },
      { name: "Caja", pos: new THREE.Vector3(6.6, 0, -4.75), color: 0x2563eb },
    ];
    const staff = staffDefs.map((def) => {
      const person = makePerson(def.color, true);
      person.group.position.copy(def.pos);
      person.group.rotation.y = 0;
      const label = textSprite(def.name, 0.52, "#ffffff", "#21160a");
      label.position.y = 2.42;
      label.visible = true;
      person.group.add(label);
      scene.add(person.group);
      return { ...person, def };
    });

    const passTrays = Array.from({ length: 5 }, (_, i) => {
      const tray = new THREE.Group();
      tray.position.set(1.75 + i * 0.55, 1.22, -3.55);
      box(tray, [0.48, 0.04, 0.36], [0, 0, 0], 0xb45309);
      cylinder(tray, 0.13, 0.12, [-0.1, 0.08, 0], 0xfacc15);
      cylinder(tray, 0.08, 0.24, [0.14, 0.13, 0], 0xdc2626);
      tray.visible = false;
      scene.add(tray);
      return tray;
    });

    let sequence = 0;
    let salesCents = 0;
    let served = 0;
    let waitTotal = 0;
    let event = "Abriendo el restaurante…";
    let elapsed = 0;
    let spawnTimer = 0.4;
    let panelTimer = 0;
    const actors: Actor[] = [];

    const spawnCustomer = () => {
      if (actors.filter((a) => a.phase !== "sale").length >= 9) return;
      sequence += 1;
      const person = makePerson(COLORS[(sequence - 1) % COLORS.length]);
      person.group.position.set(-6.2 + (Math.random() - 0.5) * 0.8, 0, 6.4);
      scene.add(person.group);
      actors.push({
        id: sequence,
        ...person,
        phase: "entra",
        target: new THREE.Vector3(-5.85, 0, 3.2),
        timer: 0,
        bornAt: elapsed,
        status: "pidiendo",
        cookProgress: 0,
        waitSpot: WAIT_SPOTS[(sequence - 1) % WAIT_SPOTS.length].clone(),
        eatAtTable: Math.random() < 0.55,
      });
      event = "Ha entrado un cliente";
    };
    controlsRef.current.spawn = spawnCustomer;
    spawnCustomer();
    spawnTimer = 2.2;

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let yaw = 0.72;
    let pitch = 0.72;
    let distance = 23;
    const pointerDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); };
    const pointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.004, 0.28, 1.25);
      lastX = e.clientX;
      lastY = e.clientY;
      controlsRef.current.cameraMode = "general";
      setCameraMode("general");
    };
    const pointerUp = () => { dragging = false; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); distance = THREE.MathUtils.clamp(distance + e.deltaY * 0.018, 12, 32); };
    renderer.domElement.addEventListener("pointerdown", pointerDown);
    renderer.domElement.addEventListener("pointermove", pointerMove);
    renderer.domElement.addEventListener("pointerup", pointerUp);
    renderer.domElement.addEventListener("wheel", wheel, { passive: false });

    const clock = new THREE.Clock();
    let raf = 0;
    const desiredCamera = new THREE.Vector3();
    const lookAt = new THREE.Vector3(0, 0.8, -0.6);

    const animatePerson = (person: ReturnType<typeof makePerson>, moving: boolean, working: boolean, time: number, offset: number) => {
      const swing = moving ? Math.sin(time * 9 + offset) * 0.62 : working ? Math.sin(time * 7 + offset) * 0.45 : Math.sin(time * 2 + offset) * 0.06;
      person.leftLeg.rotation.x = moving ? swing : 0;
      person.rightLeg.rotation.x = moving ? -swing : 0;
      person.leftArm.rotation.x = person.tray.visible ? -1.15 : -swing * 0.75;
      person.rightArm.rotation.x = person.tray.visible ? -1.15 : working ? -0.9 + swing : swing * 0.75;
      person.body.position.y = moving ? Math.abs(Math.sin(time * 9 + offset)) * 0.07 : Math.sin(time * 2.2 + offset) * 0.025;
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const dt = controlsRef.current.paused ? 0 : rawDt * controlsRef.current.speed;
      elapsed += dt;

      if (dt > 0) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnCustomer();
          spawnTimer = 3.8 + Math.random() * 4.5;
        }

        const queue = actors.filter((a) => a.phase === "entra" || a.phase === "cola" || a.phase === "pide");
        queue.forEach((actor, index) => {
          const kioskX = index % 2 === 0 ? -6.8 : -4.9;
          const row = Math.floor(index / 2);
          actor.target.set(kioskX, 0, 2.15 + row * 0.95);
          if (actor.phase === "entra" && actor.group.position.distanceTo(actor.target) < 0.18) actor.phase = index < 2 ? "pide" : "cola";
          if (actor.phase === "cola" && index < 2 && actor.group.position.distanceTo(actor.target) < 0.18) {
            actor.phase = "pide";
            actor.timer = 0;
          }
        });

        let cookingSlots = actors.filter((a) => a.status === "cocinando").length;
        for (const actor of actors) {
          if (actor.status === "recibido" && cookingSlots < 3) {
            actor.status = "cocinando";
            cookingSlots += 1;
            event = `Cocina prepara ${actor.order?.code}`;
          }
          if (actor.status === "cocinando" && actor.order) {
            actor.cookProgress += dt / actor.order.cookSeconds;
            if (actor.cookProgress >= 1) {
              actor.status = "listo";
              event = `${actor.order.code} listo en recogida`;
              const label = textSprite(actor.order.code, 0.62, "#16a34a");
              actor.label.material.map?.dispose();
              actor.label.material.map = label.material.map;
              actor.label.material.needsUpdate = true;
              actor.label.visible = true;
            }
          }
        }

        for (const actor of actors) {
          let moving = false;
          if (actor.phase === "pide") {
            actor.group.rotation.y = Math.PI;
            actor.timer += dt;
            if (actor.timer > 2.4) {
              actor.order = createRandomOrder(actor.id);
              actor.status = "recibido";
              actor.phase = "espera";
              actor.target.copy(actor.waitSpot);
              salesCents += actor.order.totalCents;
              event = `${actor.order.code}: ${actor.order.items.map((i) => i.name).join(" + ")}`;
              const label = textSprite(actor.order.code, 0.62, "#ffffff", "#21160a");
              actor.label.material.map?.dispose();
              actor.label.material.map = label.material.map;
              actor.label.material.needsUpdate = true;
              actor.label.visible = true;
            }
          } else if (actor.phase === "espera" && actor.status === "listo") {
            actor.phase = "recoge";
            actor.target.set(2.8 + ((actor.id % 3) - 1) * 0.75, 0, -2.35);
          } else if (actor.phase === "recoge" && actor.group.position.distanceTo(actor.target) < 0.18) {
            actor.timer += dt;
            actor.group.rotation.y = Math.PI;
            if (actor.timer > 0.8) {
              actor.status = "entregado";
              actor.tray.visible = true;
              actor.label.visible = false;
              served += 1;
              waitTotal += elapsed - actor.bornAt;
              event = `${actor.order?.code} entregado al cliente`;
              actor.phase = actor.eatAtTable ? "come" : "sale";
              actor.timer = 0;
              actor.target.copy(actor.eatAtTable ? WAIT_SPOTS[(actor.id + 3) % WAIT_SPOTS.length] : new THREE.Vector3(-6.2, 0, 6.6));
            }
          } else if (actor.phase === "come" && actor.group.position.distanceTo(actor.target) < 0.18) {
            actor.timer += dt;
            if (actor.timer > 5) {
              actor.phase = "sale";
              actor.tray.visible = false;
              actor.target.set(-6.2, 0, 6.6);
            }
          }

          if (actor.phase !== "pide" && !(actor.phase === "recoge" && actor.group.position.distanceTo(actor.target) < 0.18) && !(actor.phase === "come" && actor.group.position.distanceTo(actor.target) < 0.18)) {
            const direction = actor.target.clone().sub(actor.group.position);
            direction.y = 0;
            const dist = direction.length();
            if (dist > 0.08) {
              moving = true;
              direction.normalize();
              actor.group.position.addScaledVector(direction, Math.min(dist, dt * 1.65));
              actor.group.rotation.y = Math.atan2(direction.x, direction.z);
            }
          }
          animatePerson(actor, moving, actor.phase === "pide", elapsed, actor.id * 1.7);
        }

        for (let i = actors.length - 1; i >= 0; i--) {
          const actor = actors[i];
          if (actor.phase === "sale" && actor.group.position.distanceTo(actor.target) < 0.25) {
            scene.remove(actor.group);
            actors.splice(i, 1);
          }
        }

        const ready = actors.filter((a) => a.status === "listo");
        passTrays.forEach((tray, i) => { tray.visible = i < ready.length; });
        staff.forEach((person, i) => {
          const working = i < 2 ? actors.some((a) => a.status === "cocinando") : i === 2 ? ready.length > 0 : actors.some((a) => a.phase === "pide");
          animatePerson(person, false, working, elapsed, i * 2.1);
          person.group.position.x = person.def.pos.x + (working ? Math.sin(elapsed * 1.8 + i) * 0.22 : 0);
        });

        panelTimer -= dt;
        if (panelTimer <= 0) {
          panelTimer = 0.25;
          const visible = actors.filter((a) => a.order).slice(-6).reverse();
          setPanel({
            salesCents,
            served,
            active: actors.filter((a) => a.status !== "entregado").length,
            averageSeconds: served ? waitTotal / served : 0,
            event,
            orders: visible.map((a) => ({
              code: a.order!.code,
              detail: a.order!.items.map((i) => i.name).join(" + "),
              totalCents: a.order!.totalCents,
              status: a.status,
              progress: a.status === "listo" || a.status === "entregado" ? 1 : a.cookProgress,
            })),
          });
        }
      }

      const mode = controlsRef.current.cameraMode;
      if (mode === "auto") {
        const angle = elapsed * 0.08 + 0.7;
        desiredCamera.set(Math.sin(angle) * 20, 12.5, Math.cos(angle) * 20);
        lookAt.lerp(new THREE.Vector3(0, 0.8, -0.6), 0.04);
      } else if (mode === "quiosco") {
        desiredCamera.set(-10.5, 6.5, 9.5);
        lookAt.lerp(new THREE.Vector3(-5.6, 1, 0.8), 0.05);
      } else if (mode === "cocina") {
        desiredCamera.set(4.5, 7.5, 5.5);
        lookAt.lerp(new THREE.Vector3(-1.5, 1, -4.4), 0.05);
      } else {
        desiredCamera.set(Math.sin(yaw) * Math.cos(pitch) * distance, Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
        lookAt.lerp(new THREE.Vector3(0, 0.8, -0.6), 0.05);
      }
      camera.position.lerp(desiredCamera, mode === "auto" ? 0.025 : 0.055);
      camera.lookAt(lookAt);
      renderer.render(scene, camera);
    };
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
          <span>Simulación automática · datos inventados</span>
        </div>
        <a href="/">Salir</a>
      </header>
      <aside className="demo3d-panel">
        <div className="demo3d-stats">
          <div><span>Ventas</span><strong>{formatEuro(panel.salesCents)}</strong></div>
          <div><span>Entregados</span><strong>{panel.served}</strong></div>
          <div><span>En marcha</span><strong>{panel.active}</strong></div>
          <div><span>Espera media</span><strong>{panel.averageSeconds ? `${Math.round(panel.averageSeconds)} s` : "—"}</strong></div>
        </div>
        <p className="demo3d-event">{panel.event}</p>
        <div className="demo3d-orders">
          {panel.orders.length === 0 && <p>Esperando el primer pedido…</p>}
          {panel.orders.map((order) => (
            <article key={order.code}>
              <div><strong>{order.code}</strong><span>{formatEuro(order.totalCents)}</span></div>
              <p>{order.detail}</p>
              <div className="demo3d-progress"><i style={{ width: `${Math.round(order.progress * 100)}%` }} /></div>
              <small>{orderStatusLabel(order.status)}</small>
            </article>
          ))}
        </div>
        <div className="demo3d-controls">
          <button type="button" onClick={() => setPaused((value) => !value)}>{paused ? "Seguir" : "Pausa"}</button>
          <button type="button" onClick={() => controlsRef.current.spawn()}>Nuevo cliente</button>
          {[1, 2, 4].map((value) => (
            <button key={value} type="button" className={speed === value ? "active" : ""} onClick={() => setSpeed(value)}>{value}×</button>
          ))}
        </div>
        <div className="demo3d-controls cameras">
          {([["auto", "Cámara auto"], ["general", "General"], ["quiosco", "Quiosco"], ["cocina", "Cocina"]] as [CameraMode, string][]).map(([mode, label]) => (
            <button key={mode} type="button" className={cameraMode === mode ? "active" : ""} onClick={() => setCameraMode(mode)}>{label}</button>
          ))}
        </div>
        <p className="demo3d-help">Arrastra para girar. Rueda para acercar.</p>
      </aside>
    </section>
  );
}
