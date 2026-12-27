"use client";
import { useCallback, useEffect, useState } from "react";
import type { Order } from "@/lib/domain";
export default function Kitchen() {
  const [orders, setOrders] = useState<Order[]>([]); const [error, setError] = useState("");
  const load = useCallback(async () => { const r = await fetch("/api/orders"); if (r.status === 401) { location.href = "/login?next=/cocina"; return; } const d = await r.json(); if (!r.ok) setError(d.error); else setOrders(d.orders || []); }, []);
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  const [busy, setBusy] = useState("");
  async function advance(id: string, station: string) { if (busy) return; setBusy(id + station); try { const r = await fetch("/api/orders/advance", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: id, station }) }); const d = await r.json(); if (!r.ok) setError(d.error); else setError(""); await load(); } finally { setBusy(""); } }
  const stations = [...new Set(orders.flatMap(o => o.lines.map(l => l.station)))];
  return <main><header className="top"><strong>KANTADO Cocina</strong><button onClick={load}>Actualizar</button></header>
    {error && <p className="error">{error}</p>}
    {!orders.length && <p>Sin comandas. Pide en el quiosco o en el TPV.</p>}
    {stations.map(station => <section key={station}><h2>{station}</h2><div className="grid">
      {orders.filter(o => o.status !== "entregado" && o.lines.some(l => l.station === station && (l.status ?? o.status) !== "listo" && (l.status ?? o.status) !== "entregado")).map(o => <article className="card" key={o.id}>
        <div className="row"><strong className="code">{o.pickupCode}</strong><span>{o.lines.find(l => l.station === station)?.status ?? o.status}</span></div>
        <ul>{o.lines.filter(l => l.station === station).map(l => <li key={l.itemId}>{l.qty} × {l.nameEs}{l.modifierLabels?.length ? ` · ${l.modifierLabels.join(" · ")}` : ""}{l.allergens.length ? ` · ⚠ ${l.allergens.join(", ")}` : ""}</li>)}</ul>
        <p className="muted">Prometido {new Date(o.promisedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</p>
        <button disabled={!!busy} onClick={() => advance(o.id, station)}>{(o.lines.find(l => l.station === station)?.status ?? o.status) === "recibido" ? `Empezar en ${station}` : `${station} listo`}</button>
      </article>)}
    </div></section>)}
    <section><h2>pase / recogida</h2><div className="grid">
      {orders.filter(o => o.status === "listo").map(o => <article className="card" key={o.id}>
        <div className="row"><strong className="code">{o.pickupCode}</strong><span>listo</span></div>
        <ul>{o.lines.map(l => <li key={l.itemId}>{l.qty} × {l.nameEs}{l.modifierLabels?.length ? ` · ${l.modifierLabels.join(" · ")}` : ""} · {l.station}</li>)}</ul>
        <button disabled={!!busy} onClick={() => advance(o.id, "pase")}>Entregado</button>
      </article>)}
      {!orders.some(o => o.status === "listo") && <p className="muted">Nada esperando en el pase.</p>}
    </div></section>
  </main>;
}
