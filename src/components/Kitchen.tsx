"use client";
import { useCallback, useEffect, useState } from "react";
import type { Order } from "@/lib/domain";
export default function Kitchen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const load = useCallback(() => fetch("/api/orders", { headers: { "x-kantado-user": "cocina-demo" } }).then(r => r.json()).then(d => setOrders(d.orders || [])), []);
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  async function advance(id: string) { await fetch("/api/orders/advance", { method: "POST", headers: { "content-type": "application/json", "x-kantado-user": "cocina-demo" }, body: JSON.stringify({ orderId: id }) }); load(); }
  const stations = [...new Set(orders.flatMap(o => o.lines.map(l => l.station)))];
  return <main><header className="top"><strong>KANTADO Cocina</strong><button onClick={load}>Actualizar</button></header>
    {!orders.length && <p>Sin comandas. Pide en el quiosco o en el TPV.</p>}
    {stations.map(station => <section key={station}><h2>{station}</h2><div className="grid">
      {orders.filter(o => o.status !== "entregado" && o.lines.some(l => l.station === station)).map(o => <article className="card" key={o.id}>
        <div className="row"><strong className="code">{o.pickupCode}</strong><span>{o.status}</span></div>
        <ul>{o.lines.filter(l => l.station === station).map(l => <li key={l.itemId}>{l.qty} × {l.nameEs}{l.allergens.length ? ` · ⚠ ${l.allergens.join(", ")}` : ""}</li>)}</ul>
        <p className="muted">Prometido {new Date(o.promisedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</p>
        <button onClick={() => advance(o.id)}>{o.status === "recibido" ? "Empezar" : o.status === "preparando" ? "Marcar listo" : "Entregado"}</button>
      </article>)}
    </div></section>)}
  </main>;
}
