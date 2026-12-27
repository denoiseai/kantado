"use client";
import { useCallback, useEffect, useState } from "react";
type Data = { employees: { id: string; name: string; role: string }[]; shifts: { id: string; userId: string; date: string; start: string; end: string; station: string }[]; now: { userId: string; name: string; present: boolean; paused: boolean; station: string | null }[] };
export default function Personal() {
  const [data, setData] = useState<Data | null>(null); const [station, setStation] = useState("sala"); const [error, setError] = useState("");
  const load = useCallback(async () => { const r = await fetch("/api/staff"); if (r.status === 401) { location.href = "/login?next=/personal"; return; } const d = await r.json(); if (!r.ok) setError(d.error); else setData(d); }, []);
  useEffect(() => { load(); }, [load]);
  async function clock(action: string) { setError(""); const r = await fetch("/api/staff/clock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, station }) }); const d = await r.json(); if (!r.ok) setError(d.error); load(); }
  const name = (id: string) => data?.employees.find(e => e.id === id)?.name || id;
  return <main><header className="top"><strong>KANTADO Personal</strong><a href="/planificacion">Planificación</a><a href="/">Inicio</a></header>
    {error && <p className="error">{error}</p>}
    <section className="card"><h2>Mi fichaje</h2>
      <label>Estación<select value={station} onChange={e => setStation(e.target.value)}>{["sala","caja","plancha","fritura","frio","barra","reparto"].map(s => <option key={s}>{s}</option>)}</select></label>
      <div className="actions"><button onClick={() => clock("entrada")}>Entrada</button><button onClick={() => clock("pausa")}>Pausa</button><button onClick={() => clock("fin_pausa")}>Fin pausa</button><button onClick={() => clock("salida")}>Salida</button></div></section>
    <h2>Quién está ahora</h2><section className="grid">{data?.now.map(n => <article className="card" key={n.userId}><strong>{n.name}</strong><p>{n.present ? `${n.paused ? "En pausa" : "Dentro"} · ${n.station}` : "Fuera"}</p></article>)}</section>
    <h2>Cuadro de hoy</h2><section className="card">{data?.shifts.map(s => <p key={s.id}><strong>{name(s.userId)}</strong> · {s.date} {s.start}–{s.end} · {s.station}</p>)}</section>
  </main>;
}
