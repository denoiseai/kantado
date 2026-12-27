"use client";
import { useCallback, useEffect, useState } from "react";
import { demoAdminEmailForPlanning, planningAccessMessage, type PlanningSession } from "@/lib/planning-access";

type Task = { id: string; startTime: string; durationMinutes: number; title: string; category: string; ownerId: string; ownerLabel: string; status: string; confirmedBy?: string; note?: string };
type Employee = { id: string; name: string; role: string };
type Settings = { openTime: string; closeTime: string; lastOrderTime: string; foodCostPercent: number; rentHourCents: number; energyHourCents: number; consumablesHourCents: number; cardCommissionPercent: number; baseOrdersPerHour: number };
type Planning = { date: string; settings: Settings; tasks: Task[]; employees: Employee[]; summary: { total: number; done: number; inProgress: number; incidents: number; mine: number }; canWrite: boolean; me: Employee };
type Ops = {
  now: string; phase: string; alerts: string[]; oldestActiveMinutes: number;
  lowStock: { id: string; name: string; unit: string; stock: number; minimum: number; suggestedOrder: number }[];
  incidents: { id: string; title: string; category: string; severity: string; createdAt: string }[];
  forecast: { hour: string; expectedOrders: number; staff: number; recommendation: string }[];
  profitability: { salesCents: number; cashCents: number; cardCents: number; netSalesCents: number; foodCents: number; commissionCents: number; laborCents: number; fixedCents: number; resultCents: number; orders: number; delivered: number };
  closing: { tasksDone: number; tasksTotal: number; openOrders: number; openIncidents: number; lowStock: number; cashOpen: boolean; ready: boolean };
};
const euro = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;
const statusLabel: Record<string, string> = { pendiente: "Pendiente", en_curso: "En curso", hecha: "Hecha", incidencia: "Incidencia", cancelada: "Cancelada" };

export default function Planificacion() {
  const [plan, setPlan] = useState<Planning | null>(null);
  const [ops, setOps] = useState<Ops | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Task>>({});
  const [newTask, setNewTask] = useState({ startTime: "12:00", durationMinutes: 15, title: "", category: "limpieza", ownerId: "" });
  const [incident, setIncident] = useState({ title: "", category: "limpieza", severity: "media" });
  const [needsLogin, setNeedsLogin] = useState<PlanningSession | undefined>(undefined);
  const [entering, setEntering] = useState(false);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([fetch("/api/planning"), fetch("/api/operations")]);
    if (a.status === 401 || a.status === 403) {
      const me = await fetch("/api/auth/me").then((r) => r.ok ? r.json() : null).catch(() => null);
      setNeedsLogin(me?.user ?? null); setError(""); return;
    }
    const pa = await a.json(); const ob = await b.json();
    if (!a.ok) { setError("No se ha podido cargar la planificación. Prueba otra vez."); return; }
    setNeedsLogin(undefined);
    setPlan(pa); setDrafts(Object.fromEntries(pa.tasks.map((t: Task) => [t.id, t])));
    if (b.ok) setOps(ob);
    setNewTask((x) => ({ ...x, ownerId: x.ownerId || pa.me.id }));
  }, []);
  async function enterDemoAdmin(email: string) {
    setEntering(true); setError("");
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "kantado123" }) });
    if (!r.ok) { setEntering(false); setError("No se ha podido entrar como admin demo. Entra como personal."); return; }
    await load(); setEntering(false);
  }
  useEffect(() => { load(); }, [load]);

  async function post(body: unknown, ok: string) {
    setError(""); setMessage("");
    const r = await fetch("/api/planning", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    if (r.status === 401 || r.status === 403) { await load(); return; }
    if (!r.ok) { setError(d.error); return; }
    setMessage(ok); await load();
  }

  if (!plan) {
    const demoAdminEmail = demoAdminEmailForPlanning(needsLogin);
    return <main><header className="top"><strong>KANTADO Planificación</strong><a href="/">Inicio</a></header>
      {needsLogin !== undefined ? <section className="card notice"><h1>Planificación del personal</h1>
        <p>{planningAccessMessage(needsLogin)}</p>
        {error && <p>{error}</p>}
        <div className="actions">
          {demoAdminEmail && <button disabled={entering} onClick={() => enterDemoAdmin(demoAdminEmail)}>{entering ? "Entrando…" : "Entrar como admin demo"}</button>}
          <a className="buttonlink" href="/login?next=/planificacion">Entrar como personal</a>
        </div>
        {demoAdminEmail && <p className="muted">Admin demo solo para el restaurante ficticio.</p>}
      </section> : error ? <section className="card notice"><p>{error}</p><button onClick={load}>Probar otra vez</button></section> : <p>Cargando jornada…</p>}
    </main>;
  }
  const settings = plan.settings;
  return <main>
    <header className="top"><strong>KANTADO Planificación</strong><span>{plan.date}</span><a href="/">Inicio</a></header>
    <p className="muted">Jornada {settings.openTime}-{settings.closeTime} · últimos pedidos {settings.lastOrderTime} · {plan.summary.done}/{plan.summary.total} tareas hechas · {plan.summary.mine} tuyas pendientes</p>
    {error && <p className="error">{error}</p>}{message && <p className="success">{message}</p>}

    {ops && <section className="card">
      <h2>Operación ahora · {ops.now} · {ops.phase}</h2>
      {ops.alerts.length ? ops.alerts.map((a) => <p className="error" key={a}>{a}</p>) : <p>Sin alertas de cola, stock, tareas ni incidencias.</p>}
      <div className="grid">
        <article><strong>Rentabilidad día</strong><p>Ventas {euro(ops.profitability.salesCents)} · sin IVA {euro(ops.profitability.netSalesCents)}</p><p>Comida {euro(ops.profitability.foodCents)} · personal {euro(ops.profitability.laborCents)} · fijos {euro(ops.profitability.fixedCents)}</p><p><strong>Resultado {euro(ops.profitability.resultCents)}</strong> · {ops.profitability.delivered}/{ops.profitability.orders} entregados</p></article>
        <article><strong>Cierre</strong><p>Tareas {ops.closing.tasksDone}/{ops.closing.tasksTotal} · pedidos abiertos {ops.closing.openOrders}</p><p>Incidencias {ops.closing.openIncidents} · stock bajo {ops.closing.lowStock} · caja {ops.closing.cashOpen ? "abierta" : "cerrada"}</p><p>{ops.closing.ready ? "Listo para cerrar" : "Aún no se puede cerrar limpio"}</p></article>
        <article><strong>Stock mínimo / proveedor</strong>{ops.lowStock.length ? ops.lowStock.map((i) => <p key={i.id}>{i.name}: {i.stock} {i.unit} · mínimo {i.minimum} · pedir {i.suggestedOrder}</p>) : <p>Stock por encima del mínimo.</p>}
          {plan.canWrite && ops.lowStock.length > 0 && <button onClick={() => post({ action: "supplier-task" }, "Tarea de pedido a proveedor creada. Revísala antes de enviarla.")}>Crear tarea pedido proveedor</button>}</article>
      </div>
      <h3>Previsión demanda y personal</h3>
      <div className="chiprow">{ops.forecast.map((f) => <span className="chip small" key={f.hour}><strong>{f.hour}</strong>{f.expectedOrders} pedidos<br />{f.staff} personas<br />{f.recommendation}</span>)}</div>
    </section>}

    {plan.canWrite && <section className="card"><h2>Horario y supuestos</h2>
      <div className="grid">
        {(["openTime", "lastOrderTime", "closeTime"] as const).map((key) => <label key={key}>{key === "openTime" ? "Apertura" : key === "closeTime" ? "Cierre" : "Últimos pedidos"}
          <input type="time" value={settings[key]} onChange={(e) => setPlan({ ...plan, settings: { ...settings, [key]: e.target.value } })} /></label>)}
        {([["foodCostPercent", "Coste comida %"], ["baseOrdersPerHour", "Pedidos/h base"]] as const).map(([key, label]) => <label key={key}>{label}
          <input type="number" min="0" step="0.1" value={settings[key]} onChange={(e) => setPlan({ ...plan, settings: { ...settings, [key]: Number(e.target.value) || 0 } })} /></label>)}
        {([["rentHourCents", "Alquiler €/h"], ["energyHourCents", "Energía €/h"], ["consumablesHourCents", "Consumibles €/h"]] as const).map(([key, label]) => <label key={key}>{label}
          <input type="number" min="0" step="0.1" value={settings[key] / 100} onChange={(e) => setPlan({ ...plan, settings: { ...settings, [key]: Math.round((Number(e.target.value) || 0) * 100) } })} /></label>)}
      </div>
      <button onClick={() => post({ action: "settings", settings }, "Horario y supuestos guardados con auditoría.")}>Guardar horario</button>
    </section>}

    <h2>Tareas de la jornada</h2>
    <section className="grid">
      {plan.tasks.map((task) => {
        const draft = drafts[task.id] ?? task;
        const mine = task.ownerId === plan.me.id;
        return <article className="card" key={task.id}>
          <div className="row"><strong>{task.startTime} · {statusLabel[task.status]}</strong><span>{task.category}</span></div>
          {plan.canWrite ? <>
            <label>Tarea<input value={draft.title} onChange={(e) => setDrafts({ ...drafts, [task.id]: { ...draft, title: e.target.value } })} /></label>
            <div className="grid">
              <label>Hora<input type="time" value={draft.startTime} onChange={(e) => setDrafts({ ...drafts, [task.id]: { ...draft, startTime: e.target.value } })} /></label>
              <label>Minutos<input type="number" min="1" value={draft.durationMinutes} onChange={(e) => setDrafts({ ...drafts, [task.id]: { ...draft, durationMinutes: Number(e.target.value) || 15 } })} /></label>
              <label>Responsable<select value={draft.ownerId} onChange={(e) => setDrafts({ ...drafts, [task.id]: { ...draft, ownerId: e.target.value } })}>{plan.employees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></label>
              <label>Categoría<input value={draft.category} onChange={(e) => setDrafts({ ...drafts, [task.id]: { ...draft, category: e.target.value } })} /></label>
            </div>
            <div className="actions"><button onClick={() => post({ action: "task", task: draft }, "Tarea guardada con auditoría.")}>Guardar</button>
            <button onClick={() => post({ action: "task", task: { ...draft, status: "cancelada" } }, "Tarea cancelada con auditoría.")}>Cancelar tarea</button></div>
          </> : <><p>{task.title}</p><p className="muted">{task.durationMinutes} min · responsable {task.ownerLabel}</p></>}
          {(mine || plan.canWrite) && task.status !== "cancelada" && <div className="actions">
            <button onClick={() => post({ action: "confirm", taskId: task.id, status: "en_curso" }, "Tarea en curso confirmada.")}>Empiezo</button>
            <button onClick={() => post({ action: "confirm", taskId: task.id, status: "hecha" }, "Tarea hecha confirmada.")}>Hecha</button>
            <button onClick={() => post({ action: "confirm", taskId: task.id, status: "incidencia" }, "Incidencia registrada en la tarea.")}>Incidencia</button>
          </div>}
          {task.confirmedBy && <p className="muted">Confirmada por {plan.employees.find((e) => e.id === task.confirmedBy)?.name ?? task.confirmedBy}</p>}
        </article>;
      })}
    </section>

    {plan.canWrite && <section className="card"><h2>Añadir tarea</h2>
      <label>Tarea<input value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} placeholder="Limpiar baños, cambiar aceite, revisar caducidades…" /></label>
      <div className="grid">
        <label>Hora<input type="time" value={newTask.startTime} onChange={(e) => setNewTask({ ...newTask, startTime: e.target.value })} /></label>
        <label>Minutos<input type="number" min="1" value={newTask.durationMinutes} onChange={(e) => setNewTask({ ...newTask, durationMinutes: Number(e.target.value) || 15 })} /></label>
        <label>Categoría<input value={newTask.category} onChange={(e) => setNewTask({ ...newTask, category: e.target.value })} /></label>
        <label>Responsable<select value={newTask.ownerId} onChange={(e) => setNewTask({ ...newTask, ownerId: e.target.value })}>{plan.employees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></label>
      </div>
      <button onClick={() => post({ action: "task", task: newTask }, "Tarea añadida con auditoría.")}>Añadir tarea</button>
    </section>}

    <section className="card"><h2>Incidencias</h2>
      {ops?.incidents.length ? ops.incidents.map((i) => <div className="row" key={i.id}><p><strong>{i.title}</strong> · {i.category} · {i.severity}</p><button onClick={() => post({ action: "resolve-incident", incidentId: i.id }, "Incidencia resuelta con auditoría.")}>Resolver</button></div>) : <p>Sin incidencias abiertas.</p>}
      <label>Nueva incidencia<input value={incident.title} onChange={(e) => setIncident({ ...incident, title: e.target.value })} placeholder="Derrame, baño sucio, nevera caliente, aceite para cambiar…" /></label>
      <div className="grid">
        <label>Categoría<input value={incident.category} onChange={(e) => setIncident({ ...incident, category: e.target.value })} /></label>
        <label>Gravedad<select value={incident.severity} onChange={(e) => setIncident({ ...incident, severity: e.target.value })}><option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta</option></select></label>
      </div>
      <button onClick={() => post({ action: "incident", incident }, "Incidencia abierta con auditoría.")}>Abrir incidencia</button>
    </section>
  </main>;
}
