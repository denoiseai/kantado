import {
  BIN_LABELS, formatClock, formatEuro, orderStatusLabel, stationLabel,
  type DemoBinId, type DemoBins, type DemoLaneId, type DemoStation, type DemoSupplyId,
  type Profitability, type ProfitAssumptions,
} from "@/lib/demo3d";

export type CameraMode = "auto" | "general" | "quiosco" | "cocina" | "recogida";
export type OrderStatus = "pidiendo" | "recibido" | "cocinando" | "montando" | "listo" | "entregado";
export type DemandMode = "tranquilo" | "normal" | "punta";
type TaskState = "cola" | "haciendo" | "hecha";
type PanelOrder = {
  code: string; detail: string; totalCents: number; status: OrderStatus; progress: number;
  remaining: number; tasks: { station: DemoStation; label: string; remaining: number; state: TaskState }[];
  boxes: string[];
};
export type PanelState = {
  salesCents: number; served: number; active: number; averageSeconds: number;
  orders: PanelOrder[]; readyCodes: string[]; event: string; cashier: string; tablesFree: number; tablesTotal: number;
  stations: { station: DemoStation; queued: number; working: string }[];
  supplies: { id: DemoSupplyId; label: string; station: number; warehouse: number; low: boolean }[];
  bins: DemoBins; tablesDirty: number; wasteKg: number; cleaner: string;
  temps: string; oilQuality: number; cashCents: number; cardCents: number; incident: string;
  lanes: { id: DemoLaneId; label: string; count: number; capacity: number }[];
  logCount: number; bottleneck: string; simClock: string;
  staff: string[]; kitchenDetail: string; profitability: Profitability;
  dayPhase: string; dayComplete: boolean; staffSchedule: string;
  tasks: { time: string; title: string; owner: string; category: string; state: string }[];
  tasksDone: number; tasksTotal: number;
};

export function Demo3DPanel(props: {
  panel: PanelState; assumptions: ProfitAssumptions; onAssumptions: (a: ProfitAssumptions) => void; panelOpen: boolean; demandMode: DemandMode; copied: boolean;
  paused: boolean; speed: number; cameraMode: CameraMode;
  onDemandMode: (mode: DemandMode) => void; onTogglePanel: () => void;
  onDownload: (format: "md" | "csv" | "json") => void; onCopy: () => void;
  onTogglePause: () => void; onSpawn: () => void; onSpeed: (speed: number) => void;
  onCamera: (mode: CameraMode) => void; onResetSimulation: () => void;
}) {
  const { panel, assumptions, onAssumptions, panelOpen, demandMode, copied, paused, speed, cameraMode,
    onDemandMode, onTogglePanel, onDownload, onCopy, onTogglePause, onSpawn, onSpeed, onCamera, onResetSimulation } = props;
  return (
    <aside className={`demo3d-panel ${panelOpen ? "open" : "closed"}`}>
      <div className="demo3d-stats">
        <div><span>Ventas jornada</span><strong>{formatEuro(panel.salesCents)}</strong></div>
        <div><span>Entregados jornada</span><strong>{panel.served}</strong></div>
        <div><span>En marcha</span><strong>{panel.active}</strong></div>
        <div><span>Espera media</span><strong>{panel.averageSeconds ? formatClock(panel.averageSeconds) : "—"}</strong></div>
      </div>
      {panel.readyCodes.length > 0 && (
        <p className="demo3d-ready">LISTO · ACÉRCATE: {panel.readyCodes.join(" · ")}</p>
      )}
      <p className="demo3d-event">{panel.simClock} · {panel.dayPhase} · {panel.event}</p>
      <section className="demo3d-plan" aria-label="Planificación jornada">
        <strong>Planificación 12:00-23:30 · {panel.tasksDone}/{panel.tasksTotal} hechas</strong>
        <span>{panel.staffSchedule}</span>
        {panel.tasks.map((task) => <p key={`${task.time}-${task.title}`} className={task.state}><b>{task.time}</b> {task.title}<small>{task.owner} · {task.category} · {task.state}</small></p>)}
        {panel.dayComplete && <p className="done"><b>Jornada cerrada.</b> Descarga el log completo MD, CSV o JSON con resumen y rentabilidad del día.</p>}
      </section>
      <p className="demo3d-bottleneck">{panel.bottleneck}</p>
      <section className="demo3d-profit" aria-label="Rentabilidad">
        <strong>Rentabilidad jornada · supuestos editables, no datos reales</strong>
        <div>
          <span>Ventas sin IVA {formatEuro(panel.profitability.netSalesCents)}</span>
          <span>Ingredientes {formatEuro(panel.profitability.ingredientCents)}</span>
          <span>Mermas {formatEuro(panel.profitability.wasteCents)}</span>
          <span>Comisiones {formatEuro(panel.profitability.commissionCents)}</span>
          <span>Personal {panel.profitability.staffHours.toFixed(2).replace(".", ",")} h · {formatEuro(panel.profitability.laborCents)}</span>
          <span>Alquiler/energía/consumibles {formatEuro(panel.profitability.fixedCents)}</span>
          <span>Margen bruto {formatEuro(panel.profitability.grossMarginCents)} ({panel.profitability.grossMarginPercent.toFixed(1).replace(".", ",")}%)</span>
          <span className={panel.profitability.resultCents >= 0 ? "good" : "bad"}>Resultado {formatEuro(panel.profitability.resultCents)} · {formatEuro(panel.profitability.resultPerHourCents)}/h</span>
          <span>{panel.dayComplete ? "Resultado día" : "Proyección día"} {formatEuro(panel.profitability.resultPerDayCents)}</span>
          <span>Equilibrio {panel.profitability.breakEvenOrdersPerHour ? panel.profitability.breakEvenOrdersPerHour.toFixed(1).replace(".", ",") : "—"} pedidos/h · ahora {panel.profitability.ordersPerHour.toFixed(1).replace(".", ",")}/h</span>
        </div>
        <details>
          <summary>Editar supuestos</summary>
          <div className="demo3d-assumptions">
            {([
              ["vatPercent", "IVA %", 1], ["staffCount", "Personas fichadas", 1],
              ["staffHourCostCents", "Coste empresa €/h persona", 100],
              ["rentHourCents", "Alquiler €/h", 100], ["energyHourCents", "Energía €/h", 100],
              ["consumablesHourCents", "Consumibles €/h", 100],
              ["wastePercent", "Merma % ingredientes", 1], ["wasteKgCostCents", "Merma €/kg", 100],
              ["cardCommissionPercent", "Comisión tarjeta %", 1], ["onlineCommissionPercent", "Comisión online %", 1],
              ["hoursPerDay", "Horas/día", 1],
            ] as const).map(([key, label, factor]) => (
              <label key={key}>{label}
                <input type="number" step="0.1" min="0" value={assumptions[key] / factor}
                  onChange={(e) => onAssumptions({ ...assumptions, [key]: Math.max(0, Number(e.target.value) || 0) * factor })} />
              </label>
            ))}
            {Object.entries(assumptions.recipeCostCents).map(([id, cents]) => (
              <label key={id}>Receta {id} €
                <input type="number" step="0.05" min="0" value={cents / 100}
                  onChange={(e) => onAssumptions({ ...assumptions, recipeCostCents: { ...assumptions.recipeCostCents, [id]: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)) } })} />
              </label>
            ))}
          </div>
        </details>
      </section>
      <p className="demo3d-kitchen-detail">{panel.kitchenDetail}</p>
      <div className="demo3d-staff">
        <strong>Personal polivalente</strong>
        {panel.staff.map((line) => <span key={line}>{line}</span>)}
      </div>
      <div className="demo3d-controls demand">
        {([["tranquilo", "Tranquilo"], ["normal", "Normal"], ["punta", "Hora punta"]] as const).map(([mode, label]) => (
          <button key={mode} type="button" className={demandMode === mode ? "active" : ""} onClick={() => onDemandMode(mode)}>{label}</button>
        ))}
        <button type="button" onClick={() => onTogglePanel()}>{panelOpen ? "Ocultar panel" : "Ver panel"}</button>
      </div>
      <div className="demo3d-controls log">
        <span>Registro: {panel.logCount} eventos</span>
        <button type="button" onClick={() => onDownload("md")}>Descargar MD</button>
        <button type="button" onClick={() => onDownload("csv")}>CSV</button>
        <button type="button" onClick={() => onDownload("json")}>JSON</button>
        <button type="button" onClick={onCopy}>
          {copied ? "Resumen copiado" : "Copiar resumen"}
        </button>
      </div>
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
        <button type="button" onClick={() => onTogglePause()}>{paused ? "Seguir" : "Pausa"}</button>
        <button type="button" onClick={() => onSpawn()}>Nuevo cliente</button>
        {[1, 10, 30, 120, 300].map((value) => (
          <button key={value} type="button" className={speed === value ? "active" : ""} onClick={() => onSpeed(value)}>{value}×</button>
        ))}
      </div>
      <p className="demo3d-help">Velocidad {speed}×: 1 segundo tuyo = {speed} segundos del restaurante. Jornada completa en unos {Math.max(1, Math.round(41400 / speed))} segundos a esta velocidad.</p>
      <div className="demo3d-controls cameras">
        {([["auto", "Cámara auto"], ["general", "General"], ["quiosco", "Quiosco"], ["cocina", "Cocina"], ["recogida", "Recogida"]] as [CameraMode, string][]).map(([mode, label]) => (
          <button key={mode} type="button" className={cameraMode === mode ? "active" : ""} onClick={() => onCamera(mode)}>{label}</button>
        ))}
      </div>
      <p className="demo3d-help">Arrastra para girar. Rueda para acercar.</p>
    </aside>
  );
}
