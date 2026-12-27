"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ASSEMBLY_SECONDS, BIN_LABELS, DRINK_FILL_SECONDS, LANE_CAPACITY, LANE_LABELS,
  addKitchenWaste, addTrayWaste, boxLabelText, consumeSupplies, createDemoBins,
  createDemoSupplies, createGroupOrder, createOrderBoxes, emptyBin,
  assemblyStepLabel, bottleneckRecommendations, classifyLogEvent, formatClock, formatEuro, formatSimClock,
  fullestBin, logToCsv, logToJson, logToMarkdown, lowSupplies, missingSupplies, orderStatusLabel,
  receiveSupplierDelivery, restockSupply, stationLabel, supplyById, taskConsumption,
  warehouseLow, calculateProfitability, DEFAULT_PROFIT_ASSUMPTIONS, DAY_DURATION_SECONDS, DAY_TASKS, LAST_ORDER_ELAPSED,
  dayPhase, dayTaskState, demandFactor, formatDayClock, staffHoursUntil, staffScheduled, type DayTask, type ProfitAssumptions, type DemoBinId, type DemoBins, type DemoLaneId, type DemoOrder,
  type DemoOrderBox, type DemoStation,
  type DemoLogEvent, type DemoLogSummary, type DemoSupply, type DemoSupplyId,
} from "@/lib/demo3d";
import {
  ASSEMBLY, CAJA_HOME, COLORS, LAYOUT, ORDER_STAFF, PASS_BEHIND, PICKUP_SPOTS, STATION_X, TABLES, TABLE_CAPACITY, WAIT_SPOTS,
  box, buildRestaurant, createBurgerDetail, createDispenser, createTableProps, cylinder, disposeObject3D, makeMonitor, makePerson, material, setDemo3DQuality, setLabel, textSprite, type Person,
} from "./demo3d-scene";
import { Demo3DPanel, type CameraMode, type DemandMode, type OrderStatus, type PanelState } from "./demo3d-panel";
import { createDemoLog } from "./demo3d-log";
import { createSimulationOrder, syncSimulationActor } from "./demo3d-real";
import { diningAisleForTable, tableApproachZ } from "@/lib/demo3d-layout";
import { chooseDemo3DQuality, forcedDemo3DQuality } from "@/lib/demo3d-quality";

type TaskState = "cola" | "haciendo" | "hecha";
type KitchenTask = { station: DemoStation; label: string; total: number; remaining: number; state: TaskState };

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
  realOrderId?: string;
  realCode?: string;
  realStage?: number;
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
  primary: DemoStation | "caja" | "sala";
  helping?: string;
};


export default function Demo3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(10);
  const [cameraMode, setCameraMode] = useState<CameraMode>("auto");
  const [panel, setPanel] = useState<PanelState>({
    salesCents: 0, served: 0, active: 0, averageSeconds: 0, orders: [], readyCodes: [],
    event: "12:00 apertura: fichaje, mise en place, APPCC, caja y sala", cashier: "En pedidos TPV", tablesFree: TABLES.length, tablesTotal: TABLES.length,
    stations: (["parrilla", "montaje", "fritos"] as DemoStation[]).map((station) => ({ station, queued: 0, working: "Libre" })),
    supplies: createDemoSupplies().map((supply) => ({ id: supply.id, label: supply.label, station: supply.station, warehouse: supply.warehouse, low: false })),
    bins: createDemoBins(), tablesDirty: 0, wasteKg: 0, cleaner: "En sala",
    temps: "Nevera 3°C · Congelador -18°C · APPCC al día", oilQuality: 100, cashCents: 0, cardCents: 0, incident: "Sin incidencias",
    lanes: (Object.keys(LANE_LABELS) as DemoLaneId[]).map((id) => ({ id, label: LANE_LABELS[id], count: 0, capacity: LANE_CAPACITY })),
    logCount: 0, bottleneck: "Sin cuellos de botella todavía", simClock: "12:00:00", dayPhase: "Apertura y mise en place", dayComplete: false, staffSchedule: "Turno mañana · apertura · 5 personas", tasks: [], tasksDone: 0, tasksTotal: DAY_TASKS.length,
    staff: [], kitchenDetail: "Parrilla y montaje esperando comandas",
    profitability: calculateProfitability({ salesGrossCents: 0, cashCents: 0, cardCents: 0, onlineCents: 0, orders: 0, delivered: 0, elapsedSeconds: 1, wasteKg: 0, itemCounts: {} }, DEFAULT_PROFIT_ASSUMPTIONS),
  });
  const [demandMode, setDemandMode] = useState<DemandMode>("normal");
  const [panelOpen, setPanelOpen] = useState(() => typeof window === "undefined" || window.innerWidth > 700);
  const [copied, setCopied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [qualityLabel, setQualityLabel] = useState("");
  const [assumptions, setAssumptions] = useState<ProfitAssumptions>(DEFAULT_PROFIT_ASSUMPTIONS);
  const assumptionsRef = useRef(assumptions); assumptionsRef.current = assumptions;
  const controlsRef = useRef({
    paused, speed, cameraMode, demandMode, spawn: () => {},
    downloadLog: (_format: "md" | "csv" | "json") => {},
    copySummary: async () => false,
  });
  controlsRef.current.paused = paused;
  controlsRef.current.speed = speed;
  controlsRef.current.cameraMode = cameraMode;
  controlsRef.current.demandMode = demandMode;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const quality = chooseDemo3DQuality({
      width: window.innerWidth,
      devicePixelRatio: window.devicePixelRatio,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: nav.deviceMemory,
      saveData: nav.connection?.saveData,
      coarsePointer: window.matchMedia?.("(pointer: coarse)").matches,
      forced: forcedDemo3DQuality(window.location.search),
    });
    setDemo3DQuality(quality);
    setQualityLabel(quality.lite ? `Modo ligero · ${quality.reason}` : "Calidad alta");
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbfe3ff);
    if (!quality.lite) scene.fog = new THREE.Fog(0xbfe3ff, 34, 58);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    camera.position.set(16, 14, 18);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality.antialias,
        powerPreference: quality.lite ? "low-power" : "high-performance",
        stencil: false,
      });
    } catch {
      setLoadError("Este navegador no ha podido abrir el 3D.");
      return;
    }
    renderer.setPixelRatio(quality.pixelRatio);
    renderer.shadowMap.enabled = quality.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.dataset.quality = quality.lite ? "ligero" : "alto";
    mount.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a45, 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, 3.2);
    sun.position.set(8, 14, 8); sun.castShadow = quality.shadows;
    if (quality.shadows) sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    sun.shadow.camera.left = -15; sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
    scene.add(sun);
    buildRestaurant(scene);
    const kitchenMonitor = makeMonitor(scene, -3.4, 4.9);
    const pickupMonitor = makeMonitor(scene, 4.9, 4.1);

    // Cubos de basura/reciclaje y mueble de bandejas junto a las mesas
    const binDefs: { id: DemoBinId; x: number; color: number; sign: string }[] = [
      { id: "organico", x: LAYOUT.binX.organico, color: 0x92400e, sign: "ORGÁNICO" },
      { id: "envases", x: LAYOUT.binX.envases, color: 0xfacc15, sign: "ENVASES" },
      { id: "papel", x: LAYOUT.binX.papel, color: 0x2563eb, sign: "PAPEL" },
    ];
    const binLevels = {} as Record<DemoBinId, THREE.Mesh>;
    for (const def of binDefs) {
      box(scene, [0.72, 1.08, 0.62], [def.x, 0.54, LAYOUT.binZ], def.color);
      box(scene, [0.56, 0.1, 0.46], [def.x, 1.13, LAYOUT.binZ], 0x111827);
      const level = box(scene, [0.58, 0.9, 0.05], [def.x, 0.5, LAYOUT.binZ - 0.34], 0x1f2937);
      level.scale.y = 0.12;
      binLevels[def.id] = level;
      const sign = textSprite(def.sign, 0.58, def.id === "envases" ? "#a16207" : def.id === "papel" ? "#1d4ed8" : "#92400e");
      sign.position.set(def.x, 1.62, LAYOUT.binZ); scene.add(sign);
    }
    box(scene, [0.85, 1.12, 0.65], [LAYOUT.trayReturnX, 0.56, LAYOUT.binZ], 0x475569);
    const trayStack: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const tray = box(scene, [0.66, 0.045, 0.46], [LAYOUT.trayReturnX, 0.28 + i * 0.09, LAYOUT.binZ], 0xb45309);
      tray.visible = i < 2; trayStack.push(tray);
    }
    const trashSign = textSprite("BANDEJAS", 0.62, "#475569");
    trashSign.position.set(LAYOUT.trayReturnX, 1.62, LAYOUT.binZ); scene.add(trashSign);
    // Cajas del proveedor en almacén y cajones de ingredientes en estaciones
    const warehouseBoxes = Array.from({ length: 10 }, (_, i) => {
      const crate = box(scene, [0.52, 0.42, 0.52], [-10.15 + (i % 2) * 0.62, 0.24 + Math.floor(i / 2) * 0.46, -5.15], [0xd6a35c, 0x86efac, 0xfacc15][i % 3]);
      crate.visible = i < 7; return crate;
    });
    const stationCrates = (["parrilla", "montaje", "fritos"] as DemoStation[]).map((station) => {
      const crate = box(scene, [0.58, 0.42, 0.48], [STATION_X[station] + 0.82, 1.42, -6.15], 0xd6a35c);
      return { station, crate };
    });
    const drinkCrates = [0, 1, 2].map((i) => box(scene, [0.45, 0.38, 0.45], [10.65, 0.22 + i * 0.42, 0.05], 0x93c5fd));
    // Derrame e incidencia de sala
    const spill = new THREE.Group(); spill.position.set(LAYOUT.spill.x, 0.03, LAYOUT.spill.z); spill.visible = false; scene.add(spill);
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), material(0x38bdf8));
    puddle.rotation.x = -Math.PI / 2; spill.add(puddle);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 18), material(0xf97316));
    cone.position.set(0.55, 0.32, 0.2); cone.castShadow = true; spill.add(cone);
    const spillSign = textSprite("DERRAME", 0.55, "#ea580c");
    spillSign.position.set(0, 1.0, 0); spill.add(spillSign);
    const kioskJamSign = textSprite("QUIOSCO AVERIADO", 0.72, "#dc2626");
    kioskJamSign.position.set(LAYOUT.kioskX[0], 2.25, LAYOUT.kioskZ); kioskJamSign.visible = false; scene.add(kioskJamSign);

    const passTrays = Array.from({ length: 5 }, (_, i) => {
      const tray = new THREE.Group();
      tray.position.set(4.55 + i * 0.48, 1.22, -3.7);
      box(tray, [0.48, 0.04, 0.36], [0, 0, 0], 0xb45309);
      cylinder(tray, 0.13, 0.12, [-0.1, 0.08, 0], 0xfacc15);
      tray.visible = false; scene.add(tray); return tray;
    });

    const { LANE_X, laneQueues, refreshLaneVisuals } = createDispenser<Actor>(scene, LANE_LABELS, LANE_CAPACITY);
    const refreshBurgerDetail = createBurgerDetail(scene, () => actors, () => elapsed, (detail, type) => pushLog(detail, type), assemblyStepLabel);
    const workersBreakOffset = (role: Worker["role"]) => ({ parrilla: 0, montaje: 900, fritos: 1800, caja: 2700, sala: 3600 }[role]);
    const workerDefs: { role: Worker["role"]; name: string; home: THREE.Vector3; color: number }[] = [
      { role: "parrilla", name: "Parrilla", home: new THREE.Vector3(STATION_X.parrilla, 0, LAYOUT.kitchenAisleZ), color: 0x991b1b },
      { role: "montaje", name: "Montaje hamburguesas", home: new THREE.Vector3(STATION_X.montaje, 0, LAYOUT.kitchenAisleZ), color: 0xdc2626 },
      { role: "fritos", name: "Fritos", home: new THREE.Vector3(STATION_X.fritos, 0, LAYOUT.kitchenAisleZ), color: 0xea580c },
      { role: "caja", name: "Pedidos TPV", home: CAJA_HOME.clone(), color: 0x2563eb },
      { role: "sala", name: "Sala · limpieza", home: new THREE.Vector3(LAYOUT.cleanerHome.x, 0, LAYOUT.cleanerHome.z), color: 0x16a34a },
    ];
    const workers: Worker[] = workerDefs.map((def) => {
      const person = makePerson(def.color, true);
      person.group.position.copy(def.home);
      setLabel(person.label, def.name, "#ffffff", "#21160a");
      scene.add(person.group);
      return { ...person, ...def, path: [], state: def.role === "caja" ? "caja" : "libre", timer: 0, idleTimer: 20 + Math.random() * 30, idleFlip: false, breakAt: 13500 + workersBreakOffset(def.role), assemblyTaken: 0, primary: def.role };
    });
    const cashier = workers[3];
    const cleaner = workers[4];

    let sequence = 0;
    let salesCents = 0;
    let served = 0;
    const countedSales = new Set<number>();
    const countedDeliveries = new Set<number>();
    const itemCounts: Record<string, number> = {};
    let onlineCents = 0;
    let waitTotal = 0;
    let event = "12:00 apertura: equipo fichado, mise en place, APPCC, caja y sala";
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
    let onlineTimer = 900;
    let arqueoTimer = 900;
    let rotationTimer = 1800;
    let planTasks: DayTask[] = DAY_TASKS;
    const planTaskIds = new Map<string, string>();
    const startedTasks = new Set<string>();
    const finishedTasks = new Set<string>();
    let dayClosedLogged = false;
    const profitabilityNow = () => calculateProfitability({
      salesGrossCents: salesCents, cashCents, cardCents, onlineCents,
      orders: countedSales.size, delivered: served, elapsedSeconds: Math.min(elapsed, DAY_DURATION_SECONDS), wasteKg, itemCounts,
      staffHoursOverride: staffHoursUntil(elapsed),
    }, assumptionsRef.current);
    const demoLog = createDemoLog(() => ({
      elapsed, salesCents, served, profitability: profitabilityNow(), profitAssumptions: assumptionsRef.current,
      active: actors.filter((a) => a.status !== "entregado").length,
      averageWaitSeconds: served ? waitTotal / served : 0,
      dirtyTables: tableDirty.size, bins, wasteKg,
      dayPhase: dayPhase(elapsed), dayComplete: elapsed >= DAY_DURATION_SECONDS,
      tasksDone: planTasks.filter((task) => dayTaskState(task, elapsed) === "hecha").length,
      tasksTotal: planTasks.length,
      tasksCurrent: planTasks.filter((task) => dayTaskState(task, elapsed) === "en curso").map((task) => `${formatDayClock(task.start).slice(0, 5)} ${task.title} (${task.owner})`),
      staffSchedule: `${staffScheduled(elapsed).label} · ${staffScheduled(elapsed).people} personas`,
      cashCents, cardCents: cardCents - onlineCents, onlineCents,
      stockFinal: supplies.map((supply) => `${supply.label}: ${supply.station} en puesto · ${supply.warehouse} en ${supply.storage}`),
    }));
    const { logEvents, pushLog, buildSummary, queueSamples } = demoLog;
    controlsRef.current.downloadLog = demoLog.downloadLog;
    controlsRef.current.copySummary = demoLog.copySummary;
    let queueSampleTimer = 0;
    let elapsed = 0;
    let spawnTimer = 600; // 12:00 apertura y mise en place; primeros clientes 12:10
    let panelTimer = 0;
    let monitorTimer = 0;
    const actors: Actor[] = [];
    const tableTakenBy = new Map<number, number>(); // mesa -> cliente/grupo
    const tableDirty = new Set<number>();
    const { tableFood, tableDirtyProps } = createTableProps(scene);
    // Proveedor que entra por la puerta de servicio con cajas
    const supplier = makePerson(0x475569, true);
    supplier.group.position.set(LAYOUT.supplierDoor.x, 0, LAYOUT.supplierDoor.z);
    supplier.carry.visible = true; supplier.carry.scale.set(1.35, 2.4, 1.2);
    setLabel(supplier.label, "Proveedor", "#475569");
    supplier.group.visible = false; scene.add(supplier.group);
    let supplierState: "fuera" | "entra" | "deja" | "sale" = "fuera";
    let supplierPath: THREE.Vector3[] = [];
    let supplierTimerState = 0;

    const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    const setPath = (mover: { path: THREE.Vector3[] }, points: THREE.Vector3[]) => { mover.path = points.map((p) => p.clone()); };
    const atPathEnd = (mover: { group: THREE.Group; path: THREE.Vector3[] }) => mover.path.length === 0;
    const routeToTable = (actor: Actor, from: "pedido" | "recogida" | "bebidas") => {
      if (actor.tableIndex === undefined || !actor.seat) return [] as THREE.Vector3[];
      const [tx, tz] = TABLES[actor.tableIndex];
      const aisleX = diningAisleForTable(tx);
      const approachZ = tableApproachZ(tz);
      if (from === "bebidas") return [v(LAYOUT.drinks.x, approachZ), v(tx, approachZ), actor.seat];
      if (from === "recogida") return [v(6.9, LAYOUT.waitAisleZ), v(6.9, approachZ), v(tx, approachZ), actor.seat];
      return [v(-2.2, LAYOUT.waitAisleZ), v(-2.2, approachZ), v(tx, approachZ), actor.seat];
    };
    const routeFromTableToBins = (actor: Actor) => [
      v(actor.group.position.x, LAYOUT.frontAisleZ),
      v(LAYOUT.binX.envases, LAYOUT.frontAisleZ),
      v(LAYOUT.binX.envases, LAYOUT.binZ - 0.72),
    ];
    const routeToExit = () => [v(LAYOUT.entrance.x, LAYOUT.frontAisleZ), v(LAYOUT.entrance.x, LAYOUT.entrance.z + 0.55)];

    const spawnCustomer = (online = false) => {
      const maxCustomers = controlsRef.current.demandMode === "punta" ? 10 : controlsRef.current.demandMode === "normal" ? 7 : 5;
      if (actors.filter((a) => a.phase !== "sale").length >= maxCustomers) return;
      sequence += 1;
      const partySize = online ? 1 : Math.random() < 0.42 ? 1 : Math.random() < 0.55 ? 2 : Math.random() < 0.72 ? 3 : 4;
      const wheelchair = !online && Math.random() < 0.08;
      const person = makePerson(COLORS[(sequence - 1) % COLORS.length]);
      person.group.position.set(online ? LAYOUT.onlineDoor.x : LAYOUT.entrance.x + (Math.random() - 0.5) * 0.8, 0, online ? LAYOUT.onlineDoor.z : LAYOUT.entrance.z);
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
        setPath(actor, [v(LAYOUT.onlineX, LAYOUT.counterCustomerZ)]);
        placeOrder(actor);
        event = `Pedido online ${actor.order?.code}: el rider espera en recogida`;
      } else {
        event = partySize > 1
          ? `Ha entrado un grupo de ${partySize}${wheelchair ? " · mesa accesible" : ""}`
          : "Ha entrado un cliente";
      }
    };
    controlsRef.current.spawn = () => { if (elapsed < LAST_ORDER_ELAPSED) spawnCustomer(false); };
    // La simulación usa la planificación guardada en el tenant simulación real.
    void fetch("/api/simulation").then(async (response) => {
      if (!response.ok || elapsed > 900) return;
      const data = await response.json();
      const realTasks = data.planning?.tasks;
      if (!Array.isArray(realTasks) || !realTasks.length) return;
      planTasks = realTasks.filter((task: { status?: string }) => task.status !== "cancelada").map((task: { id: string; startTime: string; durationMinutes: number; title: string; ownerLabel: string; category: string }) => {
        const [h, m] = task.startTime.split(":").map(Number);
        planTaskIds.set(task.id, task.id);
        return { id: task.id, start: Math.max(0, (h - 12) * 3600 + m * 60), minutes: task.durationMinutes, title: task.title, owner: task.ownerLabel, category: task.category };
      }).sort((a: DayTask, b: DayTask) => a.start - b.start);
      pushLog(`Planificación cargada del tenant simulación: ${planTasks.length} tareas de 12:00 a 23:30`, "planificación");
    }).catch(() => {});
    // Sin clientes al cargar: los 5 empleados ya están fichados en TPV, parrilla, montaje, fritos y sala.

    let viewportAspect = 1;
    const resize = () => {
      const width = mount.clientWidth || 1; const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      viewportAspect = width / height;
      camera.aspect = viewportAspect;
      camera.fov = viewportAspect < 0.75 ? 62 : viewportAspect < 1.1 ? 55 : 48;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize); observer.observe(mount);

    let dragging = false; let lastX = 0; let lastY = 0;
    let yaw = 0.72; let pitch = 0.72; let distance = 31;
    const pointerDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); };
    const pointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.004, 0.28, 1.25);
      lastX = e.clientX; lastY = e.clientY;
      controlsRef.current.cameraMode = "general"; setCameraMode("general");
    };
    const pointerUp = () => { dragging = false; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); distance = THREE.MathUtils.clamp(distance + e.deltaY * 0.018, 13, 52); };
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
        ctx.setTransform(ctx.canvas.width / 1024, 0, 0, ctx.canvas.height / 560, 0, 0);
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
        ctx.fillStyle = "#93c5fd"; ctx.fillText(`TPV ${cashier.helping ? `ayuda ${cashier.helping}` : cashier.state === "caja" ? "en caja" : cashier.state === "montaBandeja" ? "monta bandeja" : "entregando"}`, 700, 108);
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
        ctx.setTransform(ctx.canvas.width / 1024, 0, 0, ctx.canvas.height / 560, 0, 0);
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
      const freeTable = TABLES
        .map((_, i) => i)
        .filter((i) => !tableTakenBy.has(i) && !tableDirty.has(i) && TABLE_CAPACITY[i] >= actor.partySize)
        .sort((a, b) => TABLE_CAPACITY[a] - TABLE_CAPACITY[b])[0] ?? -1;
      if (freeTable < 0) return false;
      tableTakenBy.set(freeTable, actor.id);
      actor.tableIndex = freeTable;
      actor.seat = seatSpotsFor(freeTable)[0];
      if (actor.accessible) actor.seat = v(TABLES[freeTable][0], TABLES[freeTable][1] + 1.14);
      return true;
    };
    const goToTableWait = (actor: Actor, from: "pedido" | "bebidas" = "pedido") => {
      if (actor.tableIndex === undefined || !actor.seat) return false;
      const [tx, tz] = TABLES[actor.tableIndex];
      actor.phase = "espera"; actor.waitingSeated = true; actor.timer = 0;
      setPath(actor, routeToTable(actor, from));
      event = `${actor.order?.code} espera sentado en mesa ${actor.tableIndex + 1} mientras cocina prepara`;
      return true;
    };

    const placeOrder = (actor: Actor) => {
      if (actor.order || countedSales.has(actor.id)) return;
      actor.order = createGroupOrder(actor.id, actor.partySize);
      actor.boxes = createOrderBoxes(actor.order, actor.allergy).map((box) => ({ ...box, state: "cocina" as const }));
      actor.assemblyRemaining = 18 + actor.boxes.length * 9;
      actor.tasks = actor.order.tasks.map((task) => {
        const seconds = task.seconds + (actor.allergy && task.station === "montaje" ? 45 : 0);
        return { ...task, label: actor.allergy && task.station === "montaje" ? `${task.label} · ALERGIA sin queso` : task.label, total: seconds, remaining: seconds, state: "cola" as TaskState };
      });
      actor.status = "recibido";
      countedSales.add(actor.id);
      salesCents += actor.order.totalCents;
      actor.order.items.forEach((item) => { itemCounts[item.id] = (itemCounts[item.id] ?? 0) + 1; });
      if (actor.payment === "online") onlineCents += actor.order.totalCents;
      if (actor.payment === "efectivo") cashCents += actor.order.totalCents;
      else cardCents += actor.order.totalCents;
      if (actor.channel === "caja") consumeSupplies(supplies, { bolsas: actor.partySize > 2 ? 2 : 1 });
      setLabel(actor.label, actor.order.code, actor.allergy ? "#7c3aed" : "#ffffff", actor.allergy ? "#ffffff" : "#21160a");
      event = `${actor.order.code} en cocina${actor.partySize > 1 ? ` · grupo de ${actor.partySize}` : ""}${actor.allergy ? " · ALERGIA: sin queso, bandeja separada" : ""} · listo en unos ${formatClock(actor.order.cookSeconds)}`;
      reserveTable(actor);
      if (actor.channel !== "online") {
        actor.timer = 0;
        if (actor.order.includesDrink) {
          actor.phase = "bebidas";
          setPath(actor, [v(-2.2, LAYOUT.waitAisleZ), v(6.9, LAYOUT.waitAisleZ), v(LAYOUT.drinks.x, LAYOUT.waitAisleZ), v(LAYOUT.drinks.x, LAYOUT.drinks.z)]);
        } else if (!goToTableWait(actor)) {
          actor.phase = "espera"; actor.waitingSeated = false;
          setPath(actor, [v(actor.waitSpot.x, LAYOUT.waitAisleZ), actor.waitSpot]);
        }
      }
      // Pedido real en tenant simulación aislado (Mongo), pago simulado etiquetado.
      const realLines = actor.order.items.reduce((acc, item) => {
        const existing = acc.find((line) => line.itemId === item.id);
        if (existing) existing.qty += 1;
        else acc.push({
          itemId: item.id, qty: 1,
          modifiers: actor.allergy && (item.id === "menu-hamburguesa" || item.id === "hamburguesa") ? { remove: ["queso"] } : undefined,
        });
        return acc;
      }, [] as { itemId: string; qty: number; modifiers?: { remove: string[] } }[]);
      void createSimulationOrder(actor, realLines)
        .then((order) => {
          pushLog(`Pedido real tenant simulación ${order.pickupCode} · ticket ${order.ticketNumber} · pago simulado`, "clientes-pedidos");
          event = `${order.pickupCode} creado en tenant simulación y visible en cocina real`;
        })
        .catch((error) => {
          pushLog(`Error creando pedido real en tenant simulación: ${error instanceof Error ? error.message : "error"}`, "incidencias");
        });
    };

    const clock = new THREE.Clock();
    let raf = 0;
    let visible = !document.hidden;
    let onScreen = true;
    let frameAccumulator = 0;
    let slowFrames = 0;
    let stopped = false;
    const desiredCamera = new THREE.Vector3();
    const lookAt = new THREE.Vector3(0.4, 0.8, 0.1);

    const tick = () => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      if (!visible || !onScreen) { clock.getDelta(); frameAccumulator = 0; return; }
      frameAccumulator += clock.getDelta();
      const frameInterval = 1 / quality.targetFps;
      if (frameAccumulator < frameInterval) return;
      const frameSeconds = frameAccumulator;
      frameAccumulator = 0;
      if (!quality.lite && frameSeconds > 0.034) {
        slowFrames += 1;
        if (slowFrames >= 120 && !sessionStorage.getItem("kantado-demo3d-ligero")) {
          sessionStorage.setItem("kantado-demo3d-ligero", "1");
          const url = new URL(window.location.href);
          url.searchParams.set("ligero", "1");
          window.location.replace(url);
          return;
        }
      } else slowFrames = Math.max(0, slowFrames - 2);
      const rawDt = Math.min(frameSeconds, 0.05);
      const totalDt = controlsRef.current.paused ? 0 : rawDt * controlsRef.current.speed;
      const steps = Math.max(1, Math.ceil(totalDt / 5));
      for (let step = 0; step < steps; step++) {
      const dt = totalDt / steps;
      elapsed += dt;

      if (dt > 0) {
        const demand = controlsRef.current.demandMode;
        const factor = demandFactor(elapsed);
        const activeCustomers = actors.filter((a) => a.phase !== "sale").length;
        const queuedTasks = actors.reduce((sum, a) => sum + a.tasks.filter((t) => t.state === "cola").length, 0);
        const saturated = demand === "punta"
          ? activeCustomers >= 10
          : demand === "normal"
            ? activeCustomers >= 7 || queuedTasks >= 8
            : activeCustomers >= 5 || queuedTasks >= 5;
        // Planificación real de la jornada: cada tarea entra y se confirma en el log.
        for (const task of planTasks) {
          const state = dayTaskState(task, elapsed);
          if (state !== "pendiente" && !startedTasks.has(task.id)) {
            startedTasks.add(task.id);
            event = `Tarea ${formatDayClock(task.start).slice(0, 5)} · ${task.title} · responsable ${task.owner}`;
            pushLog(event, "planificación");
            const realId = planTaskIds.get(task.id);
            if (realId) void fetch("/api/simulation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "confirm-task", taskId: realId, status: "en_curso" }) }).catch(() => {});
          }
          if (state === "hecha" && !finishedTasks.has(task.id)) {
            finishedTasks.add(task.id);
            pushLog(`Tarea hecha · ${task.title} · responsable ${task.owner} · ${task.category}`, "planificación");
            const realId = planTaskIds.get(task.id);
            if (realId) void fetch("/api/simulation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "confirm-task", taskId: realId, status: "hecha" }) }).catch(() => {});
          }
        }
        if (elapsed >= DAY_DURATION_SECONDS && !dayClosedLogged) {
          dayClosedLogged = true;
          event = "23:30 cierre completo: cocina, sala, basura, stock final, caja y APPCC cerrados. Log y resumen del día disponibles.";
          pushLog(event, "planificación");
          pushLog(`Resumen día · ventas ${formatEuro(salesCents)} · entregados ${served} · efectivo ${formatEuro(cashCents)} · tarjeta ${formatEuro(cardCents - onlineCents)} · online ${formatEuro(onlineCents)} · mermas ${wasteKg.toFixed(2).replace(".", ",")} kg`, "caja");
        }
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          if (!factor || elapsed >= LAST_ORDER_ELAPSED) {
            spawnTimer = 300;
          } else if (saturated) {
            spawnTimer = 45;
            event = demand === "punta"
              ? "Hora punta: restaurante lleno, la entrada espera a que salga gente"
              : "Capacidad controlada: cocina saturada, se frena la entrada para no colapsar";
          } else {
            spawnCustomer(false);
            const base = demand === "punta" ? 78 : demand === "normal" ? 150 : 245;
            spawnTimer = (base + Math.random() * base * 0.45) / factor;
          }
        }
        onlineTimer -= dt;
        if (onlineTimer <= 0) {
          if (!factor || elapsed >= LAST_ORDER_ELAPSED) {
            onlineTimer = 600;
          } else if (saturated && demand !== "punta") {
            onlineTimer = 180;
            event = "Online en pausa temporal: cocina saturada, no se aceptan más riders";
          } else {
            spawnCustomer(true);
            onlineTimer = ((demand === "punta" ? 420 : 720) + Math.random() * 360) / factor;
          }
        }
        queueSampleTimer -= dt;
        if (queueSampleTimer <= 0) {
          queueSampleTimer = 30;
          (["parrilla", "montaje", "fritos"] as DemoStation[]).forEach((station) => {
            queueSamples[station].push(actors.reduce((sum, a) => sum + a.tasks.filter((t) => t.station === station && t.state === "cola").length, 0));
            if (queueSamples[station].length > 240) queueSamples[station].shift();
          });
        }
        pushLog(event);
        refreshBurgerDetail();
        for (const actor of actors) syncSimulationActor(actor, pushLog);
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
          supplier.group.position.set(LAYOUT.supplierDoor.x, 0, LAYOUT.supplierDoor.z);
          supplierPath = [v(LAYOUT.supplierDrop.x, LAYOUT.supplierDrop.z)];
          event = "Llega el proveedor por detrás, directo a almacén/cámara del fondo";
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
              supplierPath = [v(LAYOUT.supplierDoor.x, LAYOUT.supplierDoor.z)];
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
            ? v(LAYOUT.kioskX[1], LAYOUT.kioskQueueZ + index * 0.95)
            : v(LAYOUT.kioskX[index % 2], LAYOUT.kioskQueueZ + Math.floor(index / 2) * 0.95);
          const key = `q${spot.x},${spot.z}`;
          if (actor.phase !== "pide" && actor.routeKey !== key) { actor.routeKey = key; setPath(actor, [v(LAYOUT.entrance.x, spot.z + 1.15), v(spot.x, spot.z + 1.15), spot]); }
          if (index < (kioskJam ? 1 : 2) && actor.group.position.distanceTo(spot) < 0.22 && actor.phase !== "pide") {
            actor.phase = "pide"; actor.timer = 0; actor.path = [];
          } else if (actor.phase === "entra") actor.phase = "cola";
        });
        const cajaQueue = actors.filter((a) => a.channel === "caja" && ["entra", "cola", "pide"].includes(a.phase));
        cajaQueue.forEach((actor, index) => {
          const spot = v(LAYOUT.orderCounterX, LAYOUT.counterCustomerZ + index * 0.95);
          const key = `c${spot.z}`;
          if (actor.phase !== "pide" && actor.routeKey !== key) { actor.routeKey = key; setPath(actor, [v(LAYOUT.entrance.x, 5.15), v(-4.35, 5.15), v(-4.35, spot.z), spot]); }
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
          const primaryStation = worker.primary === "caja" || worker.primary === "sala" ? undefined : worker.primary;
          let station: DemoStation | undefined = worker.task?.station ?? primaryStation;
          const queuedAt = (candidate: DemoStation) => actors.reduce(
            (sum, a) => sum + a.tasks.filter((t) => t.station === candidate && t.state === "cola"
              && (candidate !== "montaje" || !a.tasks.some((x) => x.station === "parrilla" && x.state !== "hecha"))).length, 0);
          if (!worker.task && (worker.state === "libre" || worker.state === "caja")) {
            const ownQueued = primaryStation ? queuedAt(primaryStation) : 0;
            if (!primaryStation || ownQueued === 0) {
              const busiest = (["parrilla", "montaje", "fritos"] as DemoStation[])
                .map((candidate) => ({ candidate, queued: queuedAt(candidate) }))
                .sort((a, b) => b.queued - a.queued)[0];
              const threshold = primaryStation ? 2 : 3;
              const canLeave = worker.primary === "caja"
                ? worker.state === "caja" && !cajaQueue.length && !actors.some((a) => a.status === "listo" || a.status === "montando")
                : worker.primary === "sala"
                  ? worker.state === "libre" && !spill && tableDirty.size < 2 && Math.max(bins.organico, bins.envases, bins.papel) < 85
                  : true;
              if (canLeave && busiest && busiest.queued >= threshold && busiest.candidate !== primaryStation) {
                station = busiest.candidate;
                if (worker.helping !== stationLabel(station)) {
                  worker.helping = stationLabel(station);
                  demoLog.noteHelpMove();
                  event = `${worker.name} (${worker.primary}) ayuda en ${stationLabel(station).toLowerCase()}: cola de ${busiest.queued}; su puesto queda sin cola crítica`;
                  pushLog(event, "personal");
                }
              }
            }
          }
          if (!station) continue;
          if ((worker.role === "caja" || worker.role === "sala") && !worker.task && worker.state !== "libre" && worker.state !== "caja") continue;
          if (worker.state === "libre") {
            const nextActor = actors.find((a) => a.tasks.some((t) => t.station === station && t.state === "cola")
              && (station !== "montaje" || !a.tasks.some((t) => t.station === "parrilla" && t.state !== "hecha")));
            const assemblyActor = undefined;
            const nextTask = nextActor?.tasks.find((t) => t.station === station && t.state === "cola");
            const missing = nextTask ? missingSupplies(supplies, taskConsumption({ ...nextTask, seconds: nextTask.total })) : [];
            const lowHere = lowSupplies(supplies).filter((supply) => supply.place === station && supply.warehouse > 0);
            if (elapsed >= worker.breakAt && station === primaryStation && !nextActor && !assemblyActor) {
              worker.state = "aDescanso"; worker.timer = 0;
              setLabel(worker.label, `${worker.name} · descanso`, "#475569");
              setPath(worker, [v(worker.group.position.x, LAYOUT.rearCorridorZ), v(LAYOUT.breakRoom.x, LAYOUT.rearCorridorZ), v(LAYOUT.breakRoom.x, LAYOUT.breakRoom.z)]);
              event = `${worker.name} se va de descanso; su estación queda en pausa si entra comanda`;
            } else if (station === "fritos" && oilQuality < 35 && !assemblyActor) {
              worker.state = "aAceite"; worker.timer = 0;
              setPath(worker, [v(STATION_X.fritos, LAYOUT.kitchenAisleZ)]);
              event = "Fritos: aceite gastado, toca cambiarlo antes de seguir friendo";
            } else if (missing.length && !assemblyActor) {
              const supply = missing[0];
              if (supply.warehouse > 0) {
                worker.supplyId = supply.id; worker.state = "aAlmacen"; worker.timer = 0;
                setPath(worker, [v(LAYOUT.storage.x, LAYOUT.storage.z)]);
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
              setPath(worker, [v(STATION_X[station], LAYOUT.kitchenAisleZ)]);
              event = `${stationLabel(station)}: ${worker.task!.label} (${nextActor.order?.code})`;
            } else if (primaryStation && tableDirty.size > 0 && !actors.some((a) => a.tasks.some((t) => t.state === "cola"))) {
              const tableIndex = [...tableDirty][0];
              worker.tableIndex = tableIndex; worker.helping = "sala"; demoLog.noteHelpMove();
              worker.state = "aMesaAyuda"; worker.timer = 0;
              setPath(worker, [v(LAYOUT.staffDoorWestX, LAYOUT.kitchenAisleZ), v(LAYOUT.staffDoorWestX, LAYOUT.counterCustomerZ), v(-2.2, LAYOUT.waitAisleZ), v(-2.2, tableApproachZ(TABLES[tableIndex][1])), v(TABLES[tableIndex][0], tableApproachZ(TABLES[tableIndex][1]))]);
              event = `${worker.name} (${worker.primary}) ayuda en sala: limpia mesa porque cocina no tiene cola`;
              pushLog(event, "personal");
            } else if (lowHere.length) {
              const supply = lowHere[0];
              worker.supplyId = supply.id; worker.state = "aAlmacen"; worker.timer = 0;
              setPath(worker, [v(LAYOUT.storage.x, LAYOUT.storage.z)]);
              event = `${supply.label} bajo en ${stationLabel(station).toLowerCase()} (${supply.station} ${supply.unit}): repone desde ${supply.storage}`;
            } else {
              worker.idleTimer -= dt;
              if (worker.idleTimer <= 0) {
                worker.idleTimer = 45 + Math.random() * 40;
                worker.idleFlip = !worker.idleFlip;
                const prepX = station === "parrilla" ? -7.45 : station === "montaje" ? -2.35 : -4.75;
                worker.state = "reposicion";
                setPath(worker, [v(worker.idleFlip ? prepX : STATION_X[station], LAYOUT.kitchenAisleZ)]);
              }
            }
          } else if (worker.state === "aEstacion" && atPathEnd(worker)) {
            worker.state = "trabajando"; worker.group.rotation.y = Math.PI;
          } else if (worker.state === "trabajando" && worker.task && worker.actor) {
            worker.group.rotation.y = Math.PI;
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
                setPath(worker, [v(STATION_X.montaje - 0.55, LAYOUT.kitchenAisleZ)]);
                event = `Parrilla termina la carne ${worker.actor.order?.code} y la lleva a montaje`;
              } else {
                worker.state = "aDispensador";
                const firstBox = worker.actor.boxes.find((box) => box.station === station && box.state === "cocina");
                setPath(worker, [v(firstBox ? LANE_X[firstBox.lane] : 2.3, LAYOUT.kitchenAisleZ)]);
                event = `${stationLabel(station)} deja cajas etiquetadas ${worker.actor.order?.code} en el dispensador`;
              }
            }
          } else if (worker.state === "aMontajeDejar" && atPathEnd(worker)) {
            worker.timer += dt;
            if (worker.timer > 6) {
              worker.timer = 0; worker.carry.visible = false;
              worker.actor = undefined; worker.task = undefined;
              if (worker.helping) { worker.state = "vuelvePuesto"; setPath(worker, [worker.home]); }
              else worker.state = "libre";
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
                worker.actor = undefined; worker.task = undefined;
                if (worker.helping) { worker.state = "vuelvePuesto"; setPath(worker, [worker.home]); }
                else worker.state = "libre";
              }
            }
          } else if (worker.state === "aMesaAyuda" && atPathEnd(worker)) {
            worker.state = "limpiaMesaAyuda"; worker.timer = 0; worker.group.rotation.y = Math.PI;
          } else if (worker.state === "limpiaMesaAyuda") {
            worker.timer += dt;
            if (worker.timer >= 35 && worker.tableIndex !== undefined) {
              tableDirty.delete(worker.tableIndex); tableDirtyProps[worker.tableIndex].visible = false;
              event = `${worker.name} deja la mesa limpia y vuelve a ${worker.primary}`;
              pushLog(event, "personal");
              worker.tableIndex = undefined; worker.helping = undefined; worker.timer = 0;
              worker.state = "vuelvePuesto";
              setPath(worker, [v(-2.2, LAYOUT.waitAisleZ), v(LAYOUT.staffDoorWestX, LAYOUT.counterCustomerZ), v(LAYOUT.staffDoorWestX, LAYOUT.kitchenAisleZ), worker.home]);
            }
          } else if (worker.state === "vuelvePuesto" && atPathEnd(worker)) {
            worker.state = worker.primary === "caja" ? "caja" : "libre";
            if (worker.helping) {
              event = `${worker.name} vuelve a ${worker.primary} tras ayudar en ${worker.helping.toLowerCase()}`;
              pushLog(event, "personal");
              worker.helping = undefined;
            }
          } else if (worker.state === "reposicion" && atPathEnd(worker)) {
            worker.state = "libre";
          } else if (worker.state === "aAlmacen" && atPathEnd(worker)) {
            worker.group.rotation.y = -Math.PI / 2;
            worker.timer += dt;
            if (worker.timer > 22) {
              worker.timer = 0; worker.carry.visible = true; worker.state = "vuelveEstacion";
              setPath(worker, [v(STATION_X[station], LAYOUT.kitchenAisleZ)]);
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
            worker.state = "cambioAceite"; worker.timer = 0; worker.group.rotation.y = Math.PI;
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
              worker.timer = 0; worker.breakAt = elapsed + 12600;
              setLabel(worker.label, worker.name, "#ffffff", "#21160a");
              worker.state = "vuelveDescanso";
              setPath(worker, [v(LAYOUT.breakRoom.x, LAYOUT.rearCorridorZ), v(worker.home.x, LAYOUT.rearCorridorZ), worker.home]);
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
            const waitingAssembly = actors.find((a) => a.status === "montando");
            const cashierBusy = cajaQueue.some((a) => a.phase === "pide") || cashier.state.includes("descanso") || cashier.state.includes("Descanso");
            if (waitingAssembly && cashierBusy && !spill && tableDirty.size < 2) {
              cleaner.actor = waitingAssembly; cleaner.assemblyTaken = 0;
              cleaner.helping = "montador pedidos"; demoLog.noteHelpMove();
              cleaner.state = "aDispensadorSala"; cleaner.job = `Montar bandeja ${waitingAssembly.order?.code}`;
              setPath(cleaner, [v(6.9, 5.15), v(6.9, LAYOUT.waitAisleZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterCustomerZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), v(2.3, LAYOUT.counterStaffZ)]);
              event = `TPV ocupado en caja: sala polivalente monta la bandeja ${waitingAssembly.order?.code} en el dispensador`;
              pushLog(event, "personal");
            } else
            if (spill.visible) {
              cleaner.state = "aDerrame"; cleaner.job = "Derrame en sala";
              setPath(cleaner, [v(LAYOUT.spill.x, LAYOUT.spill.z + 0.75)]);
              event = "Sala va a limpiar el derrame y pone el cono";
            } else if (dirtyTable !== undefined) {
              cleaner.tableIndex = dirtyTable; cleaner.state = "aMesa"; cleaner.job = `Limpiar mesa ${dirtyTable + 1}`;
              const [tx, tz] = TABLES[dirtyTable];
              setPath(cleaner, [v(diningAisleForTable(tx), 5.15), v(diningAisleForTable(tx), tableApproachZ(tz)), v(tx, tableApproachZ(tz))]);
              event = `Sala va a limpiar la mesa ${dirtyTable + 1}`;
            } else if (fullBin.level >= 72) {
              cleaner.binId = fullBin.id; cleaner.state = "aCubo"; cleaner.job = `Vaciar ${BIN_LABELS[fullBin.id].toLowerCase()}`;
              const binX = LAYOUT.binX[fullBin.id];
              setPath(cleaner, [v(binX, LAYOUT.frontAisleZ), v(binX, LAYOUT.binZ - 0.72)]);
              event = `Cubo de ${BIN_LABELS[fullBin.id].toLowerCase()} al ${fullBin.level}%: sala lo vacía`;
            } else if (bathroomTimer <= 0) {
              cleaner.state = "aBano"; cleaner.job = "Revisar y limpiar baños";
              setPath(cleaner, [v(9.9, 5.15), v(LAYOUT.wc.x, LAYOUT.wc.z)]);
              event = "Sala revisa y limpia los baños";
            } else if (lowSala.length) {
              const supply = lowSala[0];
              cleaner.supplyId = supply.id; cleaner.state = "aAlmacenSala"; cleaner.job = `Reponer ${supply.label.toLowerCase()}`;
              setPath(cleaner, [v(-2.2, 5.15), v(-2.2, LAYOUT.waitAisleZ), v(LAYOUT.staffDoorWestX, LAYOUT.counterCustomerZ), v(LAYOUT.staffDoorWestX, LAYOUT.kitchenAisleZ), v(LAYOUT.storage.x, LAYOUT.storage.z)]);
              event = `${supply.label} bajo (${supply.station} ${supply.unit}): sala repone desde almacén`;
            } else if ((cashier.state === "descanso" || cashier.state === "aDescanso") && cajaQueue.length) {
              cleaner.state = "aCubreCaja"; cleaner.job = "Cubrir pedidos TPV";
              setPath(cleaner, [v(6.9, 5.15), v(6.9, LAYOUT.waitAisleZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterCustomerZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), ORDER_STAFF]);
              event = "Sala cubre pedidos TPV mientras el cajero descansa";
            } else if (elapsed >= cleaner.breakAt) {
              cleaner.state = "aDescansoSala"; cleaner.timer = 0; cleaner.job = "Descanso";
              setLabel(cleaner.label, "Sala · descanso", "#475569");
              setPath(cleaner, [v(6.9, 5.15), v(6.9, LAYOUT.waitAisleZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterCustomerZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), v(LAYOUT.breakRoom.x, LAYOUT.rearCorridorZ), v(LAYOUT.breakRoom.x, LAYOUT.breakRoom.z)]);
              event = "Sala se va de descanso; mesas y cubos esperan si no hay urgencia";
            } else {
              cleaner.idleTimer -= dt;
              if (cleaner.idleTimer <= 0) {
                cleaner.idleTimer = 70 + Math.random() * 60;
                cleaner.idleFlip = !cleaner.idleFlip;
                cleaner.state = "patrulla";
                setPath(cleaner, cleaner.idleFlip ? [v(6.9, 5.15), v(9.9, 0.55)] : [v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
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
              setPath(cleaner, [v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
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
              setPath(cleaner, [v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
            }
          } else if (cleaner.state === "aCubo" && atPathEnd(cleaner)) {
            cleaner.state = "sacaBolsa"; cleaner.timer = 0; cleaner.group.rotation.y = 0;
          } else if (cleaner.state === "sacaBolsa") {
            cleaner.timer += dt;
            if (cleaner.timer >= 35) {
              cleaner.timer = 0; cleaner.bag.visible = true; cleaner.state = "aContenedor";
              setPath(cleaner, [v(LAYOUT.container.x + 0.95, LAYOUT.frontAisleZ), v(LAYOUT.container.x + 0.95, LAYOUT.container.z)]);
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
              setPath(cleaner, [v(LAYOUT.cleanerHome.x, LAYOUT.frontAisleZ), v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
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
              setPath(cleaner, [v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
              event = "Baños limpios, con papel y jabón";
            }
          } else if (cleaner.state === "aAlmacenSala" && atPathEnd(cleaner)) {
            cleaner.state = "cogeCajaSala"; cleaner.timer = 0; cleaner.group.rotation.y = -Math.PI / 2;
          } else if (cleaner.state === "cogeCajaSala") {
            cleaner.timer += dt;
            if (cleaner.timer >= 22) {
              cleaner.timer = 0; cleaner.carry.visible = true; cleaner.state = "reponeSala";
              const supply = cleaner.supplyId ? supplyById(supplies, cleaner.supplyId) : undefined;
              const target = supply?.place === "bebidas" ? v(LAYOUT.drinks.x, LAYOUT.drinks.z) : v(LAYOUT.sauces.x, LAYOUT.sauces.z);
              setPath(cleaner, [v(LAYOUT.staffDoorWestX, LAYOUT.kitchenAisleZ), v(LAYOUT.staffDoorWestX, LAYOUT.counterCustomerZ), v(6.9, LAYOUT.waitAisleZ), v(9.9, LAYOUT.waitAisleZ), target]);
            }
          } else if (cleaner.state === "reponeSala" && atPathEnd(cleaner)) {
            cleaner.timer += dt;
            if (cleaner.timer >= 16 && cleaner.supplyId) {
              const supply = supplyById(supplies, cleaner.supplyId);
              const moved = restockSupply(supply);
              event = `${supply.label} repuesto en sala/bebidas: +${moved} ${supply.unit}`;
              cleaner.supplyId = undefined; cleaner.carry.visible = false; cleaner.timer = 0; cleaner.job = undefined;
              cleaner.state = "vuelveSala";
              setPath(cleaner, [v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
            }
          } else if (cleaner.state === "aCubreCaja" && atPathEnd(cleaner)) {
            cleaner.state = "cubreCaja"; cleaner.group.rotation.y = 0;
          } else if (cleaner.state === "cubreCaja") {
            cleaner.group.rotation.y = 0;
            if (cashier.state === "caja") {
              cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterCustomerZ), v(6.9, LAYOUT.waitAisleZ), v(6.9, 5.15), v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
              event = "Pedidos TPV vuelve a caja; sala sigue con mesas y limpieza";
            }
          } else if (cleaner.state === "aDescansoSala" && atPathEnd(cleaner)) {
            cleaner.state = "descansoSala"; cleaner.timer = 0;
          } else if (cleaner.state === "descansoSala") {
            cleaner.timer += dt;
            if (cleaner.timer >= 300 || spill.visible || tableDirty.size > 1) {
              cleaner.timer = 0; cleaner.breakAt = elapsed + 12600;
              setLabel(cleaner.label, cleaner.name, "#ffffff", "#21160a");
              cleaner.job = undefined; cleaner.state = "vuelveSala";
              setPath(cleaner, [v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
              event = "Sala vuelve del descanso";
            }
          } else if (cleaner.state === "aDispensadorSala" && atPathEnd(cleaner)) {
            cleaner.state = "montaBandejaSala"; cleaner.timer = 0; cleaner.tray.visible = true;
            cleaner.tray.scale.setScalar(1.25); cleaner.group.rotation.y = Math.PI;
            setLabel(cleaner.label, `MONTANDO ${cleaner.actor?.order?.code ?? ""}`, "#16a34a");
          } else if (cleaner.state === "montaBandejaSala" && cleaner.actor) {
            cleaner.group.rotation.y = Math.PI;
            cleaner.timer += dt;
            cleaner.actor.assemblyRemaining = Math.max(0, cleaner.actor.assemblyRemaining - dt);
            const shouldTake = Math.min(cleaner.actor.boxes.length, Math.floor(cleaner.timer / 14));
            while (cleaner.assemblyTaken < shouldTake) {
              const box = cleaner.actor.boxes[cleaner.assemblyTaken];
              const queue = laneQueues[box.lane];
              const index = queue.findIndex((entry) => entry.box.id === box.id);
              if (index < 0) break;
              queue.splice(index, 1); box.state = "bandeja"; cleaner.assemblyTaken += 1;
              cleaner.group.position.x = LANE_X[box.lane];
              setLabel(cleaner.label, `MONTANDO ${cleaner.actor.order!.code} ${cleaner.assemblyTaken}/${cleaner.actor.boxes.length}`, "#16a34a");
              refreshLaneVisuals();
              event = `Sala montadora coge del carril ${LANE_LABELS[box.lane].toLowerCase()}: ${boxLabelText(cleaner.actor.order!.code, box)}`;
              pushLog(event, "dispensador");
            }
            if (cleaner.assemblyTaken >= cleaner.actor.boxes.length && cleaner.timer >= cleaner.actor.boxes.length * 14 + 18) {
              consumeSupplies(supplies, {
                servilletas: Math.min(cleaner.actor.partySize * 2, supplyById(supplies, "servilletas").station),
                salsas: Math.min(cleaner.actor.partySize, supplyById(supplies, "salsas").station),
              });
              cleaner.actor.status = "listo";
              setLabel(cleaner.actor.label, cleaner.actor.order!.code, "#16a34a");
              event = `Sala añade servilletas/salsas y llama ${cleaner.actor.order!.code}: bandeja lista en el pase`;
              pushLog(event, "dispensador");
              cleaner.actor = undefined; cleaner.tray.visible = false; cleaner.tray.scale.setScalar(1);
              cleaner.helping = undefined; cleaner.job = undefined;
              setLabel(cleaner.label, cleaner.name, "#ffffff", "#21160a");
              cleaner.state = "vuelveSala";
              setPath(cleaner, [v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterCustomerZ), v(6.9, LAYOUT.waitAisleZ), v(6.9, 5.15), v(LAYOUT.cleanerHome.x, LAYOUT.cleanerHome.z)]);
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
          if (cashier.state === "aCaja" && atPathEnd(cashier)) {
            cashier.state = "caja"; cashier.group.rotation.y = 0;
          } else if (cashier.state === "caja") {
            cashier.group.rotation.y = 0;
            if (servingCaja && Math.abs(cashier.group.position.x - ORDER_STAFF.x) > 0.25) {
              cashier.state = "aCaja";
              setPath(cashier, [v(cashier.group.position.x, LAYOUT.counterStaffZ), ORDER_STAFF]);
              event = "Pedidos TPV va por detrás del mostrador a atender la caja; recogida queda separada";
            } else
            if (elapsed >= cashier.breakAt && !readyActor && !servingCaja && !cajaQueue.length) {
              cashier.state = "aDescansoCaja"; cashier.timer = 0;
              setLabel(cashier.label, "Pedidos TPV · descanso", "#475569");
              setPath(cashier, [v(cashier.group.position.x, LAYOUT.counterStaffZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), v(LAYOUT.breakRoom.x, LAYOUT.rearCorridorZ), v(LAYOUT.breakRoom.x, LAYOUT.breakRoom.z)]);
              event = "Pedidos TPV se va de descanso; sala cubre la caja si viene alguien";
            } else if (arqueoTimer <= 0 && !readyActor && !servingCaja && !cajaQueue.length) {
              cashier.state = "arqueo"; cashier.timer = 0;
              event = `Arqueo de caja: efectivo ${formatEuro(cashCents)} · tarjeta/online ${formatEuro(cardCents)}`;
            } else if (assemblyActor && !servingCaja) {
              cashier.actor = assemblyActor; cashier.state = "aDispensadorTPV"; cashier.timer = 0; cashier.assemblyTaken = 0;
              setPath(cashier, [v(cashier.group.position.x, LAYOUT.counterStaffZ), v(2.3, LAYOUT.counterStaffZ)]);
              event = `Montador de pedidos TPV va al dispensador por ${assemblyActor.order?.code} (${assemblyActor.boxes.length} cajas)`;
            } else if (readyActor && !servingCaja) {
              cashier.actor = readyActor; cashier.state = "aPase";
              setPath(cashier, [v(cashier.group.position.x, LAYOUT.counterStaffZ), PASS_BEHIND]);
              event = `Pedidos TPV va a por la bandeja ${readyActor.order?.code}`;
            }
          } else if (cashier.state === "aDispensadorTPV" && atPathEnd(cashier)) {
            cashier.state = "montaBandeja"; cashier.timer = 0; cashier.tray.visible = true;
            cashier.tray.scale.setScalar(1.25);
            cashier.group.rotation.y = Math.PI;
            setLabel(cashier.label, `MONTANDO ${cashier.actor?.order?.code ?? ""}`, "#2563eb");
            event = `Montador TPV en el dispensador: bandeja vacía para ${cashier.actor?.order?.code}, coge cajas por carriles`;
          } else if (cashier.state === "montaBandeja" && cashier.actor) {
            cashier.group.rotation.y = Math.PI;
            cashier.timer += dt;
            cashier.actor.assemblyRemaining = Math.max(0, cashier.actor.assemblyRemaining - dt);
            const shouldTake = Math.min(cashier.actor.boxes.length, Math.floor(cashier.timer / 14));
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
              cashier.group.position.x = LANE_X[box.lane];
              cashier.tray.scale.setScalar(1.25 + cashier.assemblyTaken * 0.08);
              setLabel(cashier.label, `MONTANDO ${cashier.actor.order!.code} ${cashier.assemblyTaken}/${cashier.actor.boxes.length}`, "#2563eb");
              refreshLaneVisuals();
              event = `Montador TPV coge del carril ${LANE_LABELS[box.lane].toLowerCase()} y pone en bandeja: ${boxLabelText(cashier.actor.order!.code, box)} (${cashier.assemblyTaken}/${cashier.actor.boxes.length})`;
              pushLog(event, "dispensador");
            }
            if (cashier.assemblyTaken >= cashier.actor.boxes.length && cashier.timer >= cashier.actor.boxes.length * 14 + 18) {
              consumeSupplies(supplies, {
                servilletas: Math.min(cashier.actor.partySize * 2, supplyById(supplies, "servilletas").station),
                salsas: Math.min(cashier.actor.partySize, supplyById(supplies, "salsas").station),
              });
              cashier.actor.status = "listo";
              setLabel(cashier.actor.label, cashier.actor.order!.code, "#16a34a");
              cashier.state = "aEntregar"; cashier.timer = 0;
              setPath(cashier, [PASS_BEHIND]);
              setLabel(cashier.label, `¡${cashier.actor.order!.code} LISTO!`, "#16a34a");
              event = `Montador TPV añade servilletas y salsas, llama ${cashier.actor.order!.code}: bandeja montada con ${cashier.actor.boxes.length} cajas etiquetadas · LISTO en el monitor`;
              pushLog(event, "dispensador");
            }
          } else if (cashier.state === "aPase" && atPathEnd(cashier)) {
            cashier.timer += dt;
            if (cashier.timer > 5) {
              cashier.timer = 0; cashier.tray.visible = true; cashier.state = "aEntregar";
              setPath(cashier, [PASS_BEHIND]);
            }
          } else if (cashier.state === "aEntregar" && atPathEnd(cashier)) {
            cashier.state = "entregando"; cashier.timer = 0;
          } else if (cashier.state === "entregando" && cashier.actor) {
            const customer = cashier.actor;
            cashier.group.rotation.y = -Math.PI / 2;
            const deliverySpot = customer.channel === "online" ? v(LAYOUT.onlineX, LAYOUT.counterCustomerZ) : v(LAYOUT.pickupX, LAYOUT.counterCustomerZ);
            if (customer.phase !== "recoge") {
              customer.phase = "recoge"; customer.waitingSeated = false;
              setPath(customer, [v(deliverySpot.x, LAYOUT.waitAisleZ), deliverySpot]);
            }
            cashier.timer += dt;
            if (cashier.timer > 45 && customer.group.position.distanceTo(deliverySpot) >= 1.15) {
              customer.group.position.copy(deliverySpot); customer.path = [];
              event = `${customer.order?.code} llega a recogida al oír su código`;
            }
            if (customer.phase === "recoge" && customer.group.position.distanceTo(deliverySpot) < 1.15) {
              if (cashier.timer > 8) {
                cashier.tray.visible = false;
                cashier.tray.scale.setScalar(1);
                setLabel(cashier.label, cashier.name, "#ffffff", "#21160a");
                customer.cup.visible = false;
                customer.label.visible = false;
                customer.status = "entregado"; customer.deliveredAt = elapsed;
                if (!countedDeliveries.has(customer.id)) { countedDeliveries.add(customer.id); served += 1; waitTotal += elapsed - customer.bornAt; }
                if (customer.channel === "online") {
                  customer.bag.visible = true; customer.tray.visible = false;
                  customer.phase = "sale";
                  setPath(customer, [v(LAYOUT.onlineDoor.x + 0.45, LAYOUT.onlineDoor.z)]);
                  event = `${customer.order?.code} entregado al rider en recogida online`;
                } else if (customer.tableIndex !== undefined && customer.seat) {
                  customer.tray.visible = true;
                  customer.tray.scale.setScalar(1 + (customer.partySize - 1) * 0.18);
                  customer.companions.forEach((mate) => { mate.tray.visible = true; });
                  const [tx, tz] = TABLES[customer.tableIndex];
                  customer.phase = "come"; customer.timer = 0; customer.waitingSeated = false;
                  setPath(customer, customer.order?.includesDrink
                    ? [v(6.9, LAYOUT.waitAisleZ), v(LAYOUT.drinks.x, LAYOUT.waitAisleZ), v(LAYOUT.drinks.x, LAYOUT.drinks.z), ...routeToTable(customer, "bebidas")]
                    : routeToTable(customer, "recogida"));
                  event = `${customer.order?.code} lleva ${customer.partySize > 1 ? `${customer.partySize} bandejas` : "su bandeja"} a bebidas y a su mesa ${customer.tableIndex + 1}`;
                } else if (customer.eatAtTable && reserveTable(customer) && customer.seat && customer.tableIndex !== undefined) {
                  customer.tray.visible = true;
                  customer.tray.scale.setScalar(1 + (customer.partySize - 1) * 0.18);
                  customer.companions.forEach((mate) => { mate.tray.visible = true; });
                  const [tx, tz] = TABLES[customer.tableIndex];
                  customer.phase = "come"; customer.timer = 0;
                  setPath(customer, customer.order?.includesDrink
                    ? [v(6.9, LAYOUT.waitAisleZ), v(LAYOUT.drinks.x, LAYOUT.waitAisleZ), v(LAYOUT.drinks.x, LAYOUT.drinks.z), ...routeToTable(customer, "bebidas")]
                    : routeToTable(customer, "recogida"));
                  event = `${customer.order?.code} lleva la bandeja a bebidas y se sienta a comer en mesa ${customer.tableIndex + 1}`;
                } else if (customer.eatAtTable && actors.filter((a) => a.phase === "espera" && a.status === "entregado").length < 2) {
                  customer.tray.visible = true;
                  customer.phase = "espera"; customer.timer = 0;
                  setPath(customer, [v(customer.waitSpot.x, LAYOUT.waitAisleZ), customer.waitSpot]);
                  event = `Mesas llenas o sucias: ${customer.order?.code} espera mesa limpia con la bandeja`;
                } else {
                  customer.bag.visible = true; customer.tray.visible = false;
                  consumeSupplies(supplies, { bolsas: Math.min(customer.partySize > 2 ? 2 : 1, supplyById(supplies, "bolsas").station) });
                  customer.phase = "sale";
                  setPath(customer, [v(-2.2, LAYOUT.waitAisleZ), v(-4.35, 5.15), v(LAYOUT.entrance.x, 5.15), ...routeToExit()]);
                  event = `${customer.order?.code} se lo lleva en bolsa para fuera`;
                }
                cashier.actor = undefined; cashier.state = "vuelveCaja";
                setPath(cashier, [CAJA_HOME]);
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
              cashier.timer = 0; cashier.breakAt = elapsed + 12600;
              setLabel(cashier.label, cashier.name, "#ffffff", "#21160a");
              cashier.state = "vuelveCaja";
              setPath(cashier, [v(LAYOUT.breakRoom.x, LAYOUT.rearCorridorZ), v(LAYOUT.staffDoorEastX, LAYOUT.counterStaffZ), CAJA_HOME]);
              event = "Pedidos TPV vuelve del descanso";
            }
          }
        }

        // Clientes
        for (const actor of actors) {
          let moving = false;
          let seated = false;
          if (actor.phase === "bebidas") {
            const spotZ = actor.path[actor.path.length - 1]?.z ?? LAYOUT.drinks.z;
            if (atPathEnd(actor) || actor.group.position.distanceTo(v(LAYOUT.drinks.x, spotZ)) < 0.2) {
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
                  setPath(actor, [v(6.9, LAYOUT.waitAisleZ), v(PICKUP_SPOTS[Math.min(index, 2)].x, LAYOUT.waitAisleZ), PICKUP_SPOTS[Math.min(index, 2)]]);
                } else if (!goToTableWait(actor, "bebidas")) {
                  actor.phase = "espera";
                  setPath(actor, [v(actor.waitSpot.x, LAYOUT.waitAisleZ), actor.waitSpot]);
                  event = `${actor.order?.code} se ha puesto la bebida y espera de pie`;
                }
              }
            }
          } else if (actor.phase === "espera" && actor.status === "listo") {
            actor.phase = "recoge"; actor.waitingSeated = false;
            const index = actors.filter((a) => a.phase === "recoge" && a.id !== actor.id).length;
            const spot = PICKUP_SPOTS[Math.min(index, 2)];
            setPath(actor, [v(actor.group.position.x, LAYOUT.waitAisleZ), v(spot.x, LAYOUT.waitAisleZ), spot]);
          } else if (actor.phase === "espera" && actor.status === "entregado") {
            // Esperando mesa con la bandeja
            actor.timer += dt;
            if (reserveTable(actor) && actor.tableIndex !== undefined && actor.seat) {
              const [tx, tz] = TABLES[actor.tableIndex];
              actor.phase = "come"; actor.timer = 0;
              setPath(actor, routeToTable(actor, "recogida"));
              event = `${actor.order?.code} ya tiene mesa limpia y se sienta`;
            } else if (actor.timer > 240) {
              actor.phase = "sale"; actor.tray.visible = false; actor.bag.visible = true;
              setPath(actor, [v(-2.2, LAYOUT.waitAisleZ), v(-4.35, 5.15), v(LAYOUT.entrance.x, 5.15), ...routeToExit()]);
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
              actor.companions.forEach((mate) => { mate.tray.visible = false; });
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
                actor.companions.forEach((mate) => { mate.tray.visible = true; });
                if (tableIndex !== undefined) {
                  tableFood[tableIndex].tray.visible = false;
                  tableTakenBy.delete(tableIndex);
                  tableDirty.add(tableIndex);
                  tableDirtyProps[tableIndex].visible = true;
                  actor.tableIndex = undefined;
                }
                setPath(actor, routeFromTableToBins(actor));
                event = `${actor.order?.code} termina de comer, recoge la bandeja y va a los cubos`;
              }
            }
          } else if (actor.phase === "sale" && actor.tray.visible && actor.group.position.distanceTo(v(LAYOUT.binX.envases, LAYOUT.binZ - 0.72)) < 0.28 && atPathEnd(actor)) {
            actor.timer += dt;
            actor.group.rotation.y = 0;
            if (actor.timer > 18) {
              actor.timer = 0; actor.tray.visible = false;
              actor.companions.forEach((mate) => { mate.tray.visible = false; });
              addTrayWaste(bins, actor.order?.includesDrink ?? false);
              trayCount = Math.min(8, trayCount + actor.partySize);
              setPath(actor, routeToExit());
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
                setPath(mate, [v(9.9, tableApproachZ(TABLES[actor.tableIndex][1])), v(TABLES[actor.tableIndex][0], tableApproachZ(TABLES[actor.tableIndex][1])), seat]);
              }
            } else if (atTable && actor.tableIndex !== undefined) {
              const seat = seatSpotsFor(actor.tableIndex)[mate.seatIndex];
              if (mate.group.position.distanceTo(seat) > 0.2 && mate.path.length === 0) {
                const [tx, tz] = TABLES[actor.tableIndex];
                setPath(mate, [v(diningAisleForTable(tx), tableApproachZ(tz)), v(tx, tableApproachZ(tz)), seat]);
              }
              if (mate.group.position.distanceTo(seat) < 0.2 && mate.path.length === 0) {
                mateSeated = true;
                mate.group.rotation.y = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][mate.seatIndex];
                mate.cup.visible = actor.phase === "come";
                if (actor.waitingSeated && Math.random() < dt / 900) {
                  mate.bathroomTimer = 150;
                  setPath(mate, [v(9.9, tableApproachZ(TABLES[actor.tableIndex][1])), v(LAYOUT.wc.x, LAYOUT.wc.z)]);
                  event = `Un acompañante de ${actor.order?.code} va al baño mientras espera`;
                }
              }
            } else if (actor.phase !== "sale" || mate.group.position.z < LAYOUT.entrance.z) {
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
          if (actor.phase === "sale" && !actor.tray.visible && (actor.group.position.z > LAYOUT.entrance.z + 0.35 || actor.group.position.x > LAYOUT.onlineDoor.x + 0.25)) {
            scene.remove(actor.group);
            disposeObject3D(actor.group);
            actor.companions.forEach((mate) => { scene.remove(mate.group); disposeObject3D(mate.group); });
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
        if (monitorTimer <= 0) { monitorTimer = quality.monitorIntervalSeconds; drawMonitors(); }
        panelTimer -= rawDt;
        if (panelTimer <= 0) {
          panelTimer = quality.panelIntervalSeconds;
          const visible = actors.filter((a) => a.order).slice(-6).reverse();
          setPanel({
            salesCents, served, profitability: profitabilityNow(),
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
            logCount: logEvents.length,
            bottleneck: bottleneckRecommendations(buildSummary())[0],
            simClock: formatDayClock(elapsed), dayPhase: dayPhase(elapsed), dayComplete: elapsed >= DAY_DURATION_SECONDS,
            staffSchedule: `${staffScheduled(elapsed).label} · ${staffScheduled(elapsed).people} personas · ${staffHoursUntil(elapsed).toFixed(1).replace(".", ",")} h personal acumuladas`,
            tasksDone: planTasks.filter((task) => dayTaskState(task, elapsed) === "hecha").length, tasksTotal: planTasks.length,
            tasks: planTasks.filter((task) => dayTaskState(task, elapsed) !== "hecha").slice(0, 6).map((task) => ({ time: formatDayClock(task.start).slice(0, 5), title: task.title, owner: task.owner, category: task.category, state: dayTaskState(task, elapsed) })),
            staff: workers.map((worker) => `${worker.name} · principal ${worker.primary}${worker.helping ? ` → ayuda ${worker.helping}` : ""} · ${worker.state}`),
            kitchenDetail: (() => {
              const grill = actors.flatMap((a) => a.tasks.filter((t) => t.station === "parrilla" && t.state === "haciendo").map((t) => `${a.order?.code ?? ""} carne ${Math.round((1 - t.remaining / t.total) * 100)}%`));
              const assemblyActor = actors.find((a) => a.tasks.some((t) => t.station === "montaje" && t.state === "haciendo"));
              const assemblyTask = assemblyActor?.tasks.find((t) => t.station === "montaje" && t.state === "haciendo");
              const step = assemblyTask ? assemblyStepLabel(assemblyTask, assemblyActor?.allergy ?? false) : "esperando";
              return `Parrilla: ${grill.length ? grill.join(" · ") : "sin carne"} | Montaje ${assemblyActor?.order?.code ?? ""}: ${step}`;
            })(),
            cashier: cashier.state === "montaBandeja" && cashier.actor
              ? `Montador TPV: ${cashier.actor.order!.code} · ${cashier.assemblyTaken}/${cashier.actor.boxes.length} cajas en bandeja`
              : cleaner.state === "montaBandejaSala" && cleaner.actor
                ? `Sala montadora: ${cleaner.actor.order!.code} · ${cleaner.assemblyTaken}/${cleaner.actor.boxes.length} cajas`
                : actors.some((a) => a.status === "montando")
                  ? `Cola dispensador: ${actors.filter((a) => a.status === "montando").map((a) => a.order?.code).join(", ")} esperando montador`
                  : cashier.state === "caja" ? "En pedidos TPV" : cashier.state === "entregando" ? "Entregando pedido" : cashier.state === "arqueo" ? "Haciendo arqueo" : cashier.state.includes("descanso") || cashier.state.includes("Descanso") ? "De descanso" : "Va / vuelve de recogida",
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

} // pasos de simulación: a 300× no se salta la jornada de golpe
      const mode = controlsRef.current.cameraMode;
      if (mode === "auto") {
        const angle = elapsed * 0.008 + 0.7;
        const radius = viewportAspect < 0.75 ? 40 : viewportAspect < 1.1 ? 34 : 27;
        desiredCamera.set(Math.sin(angle) * radius, viewportAspect < 0.75 ? 27 : 16, Math.cos(angle) * radius);
        lookAt.lerp(new THREE.Vector3(0, 0.8, -0.6), 0.04);
      } else if (mode === "quiosco") {
        desiredCamera.set(viewportAspect < 0.75 ? -17 : -13, viewportAspect < 0.75 ? 12 : 7.5, viewportAspect < 0.75 ? 13 : 8.5); lookAt.lerp(new THREE.Vector3(-6.8, 1, -0.4), 0.05);
      } else if (mode === "cocina") {
        desiredCamera.set(viewportAspect < 0.75 ? 7 : 4.5, viewportAspect < 0.75 ? 13 : 7.5, viewportAspect < 0.75 ? 8 : 3.5); lookAt.lerp(new THREE.Vector3(-1.6, 1.2, -5.8), 0.05);
      } else if (mode === "recogida") {
        desiredCamera.set(viewportAspect < 0.75 ? 8 : 5.4, viewportAspect < 0.75 ? 11 : 6.2, viewportAspect < 0.75 ? 9 : 4.8); lookAt.lerp(new THREE.Vector3(3.2, 1.8, -4.3), 0.05);
      } else {
        const framedDistance = viewportAspect < 0.75 ? Math.max(distance, 42) : viewportAspect < 1.1 ? Math.max(distance, 35) : distance;
        desiredCamera.set(Math.sin(yaw) * Math.cos(pitch) * framedDistance, Math.sin(pitch) * framedDistance, Math.cos(yaw) * Math.cos(pitch) * framedDistance);
        lookAt.lerp(new THREE.Vector3(0, 0.8, -0.6), 0.05);
      }
      camera.position.lerp(desiredCamera, mode === "auto" ? 0.025 : 0.055);
      camera.lookAt(lookAt);
      renderer.render(scene, camera);
    };
    const onVisibility = () => { visible = !document.hidden; clock.getDelta(); };
    document.addEventListener("visibilitychange", onVisibility);
    const intersection = new IntersectionObserver((entries) => { onScreen = entries[0]?.isIntersecting ?? true; clock.getDelta(); });
    intersection.observe(mount);
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stopped = true;
      cancelAnimationFrame(raf);
      setLoadError("El móvil ha cerrado el 3D por memoria. Prueba en modo ligero.");
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    drawMonitors();
    tick();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("wheel", wheel);
      disposeObject3D(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <section className="demo3d">
      <div ref={mountRef} className="demo3d-canvas" aria-label="Simulación 3D del restaurante KANTADO" />
      {loadError && (
        <div className="demo3d-fallback" role="alert">
          <strong>No se ha podido cargar el 3D</strong>
          <p>{loadError}</p>
          <div>
            <a href="/demo-3d?ligero=1">Reintentar en modo ligero</a>
            <a href="/demo-3d">Reintentar normal</a>
          </div>
        </div>
      )}
      <header className="demo3d-header">
        <div>
          <strong>KANTADO 3D</strong>
          <span>Jornada 12:00-23:30 · planificación, picos, limpieza y cierre{qualityLabel ? ` · ${qualityLabel}` : ""}</span>
        </div>
        <a href="/">Salir</a>
      </header>
      <Demo3DPanel
        panel={panel} assumptions={assumptions} onAssumptions={setAssumptions} panelOpen={panelOpen} demandMode={demandMode} copied={copied}
        paused={paused} speed={speed} cameraMode={cameraMode}
        onDemandMode={setDemandMode} onTogglePanel={() => setPanelOpen((value) => !value)}
        onDownload={(format) => controlsRef.current.downloadLog(format)}
        onCopy={async () => { setCopied(await controlsRef.current.copySummary()); }}
        onTogglePause={() => setPaused((value) => !value)}
        onSpawn={() => controlsRef.current.spawn()} onSpeed={setSpeed} onCamera={setCameraMode}
        onResetSimulation={async () => {
          if (!window.confirm("¿Reiniciar solo el tenant simulación? No toca el restaurante demo principal.")) return;
          const response = await fetch("/api/simulation", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "reset" }),
          });
          const data = await response.json();
          if (!response.ok) {
            window.alert(`${data.error || "No se pudo reiniciar"}. Entra como admin@simulacion.kantado.local / kantado123 y vuelve a la demo 3D.`);
            location.href = "/login?next=/demo-3d";
            return;
          }
          window.alert(`Tenant simulación reiniciado: ${data.removedOrders} pedidos borrados. Ventas y entregados vuelven a cero.`);
          location.reload();
        }}
      />
    </section>
  );
}
