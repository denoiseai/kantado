"use client";
import { useEffect, useMemo, useState } from "react";
import { formatMoney, type MenuItem, type Order } from "@/lib/domain";

export default function OrderApp({ mode }: { mode: "kiosko" | "tpv" }) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [lang, setLang] = useState<"es" | "en">("es");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const user = mode === "kiosko" ? "quiosco-demo" : "caja-demo";
  useEffect(() => { fetch("/api/menu", { headers: { "x-kantado-user": user } }).then(r => r.json()).then(d => setMenu(d.menu || [])); }, [user]);
  const total = useMemo(() => menu.reduce((s, m) => s + m.priceCents * (cart[m.id] || 0), 0), [menu, cart]);
  async function pay(method: "tarjeta_simulada" | "efectivo") {
    setError("");
    const lines = Object.entries(cart).filter(([, q]) => q > 0).map(([itemId, qty]) => ({ itemId, qty }));
    const r = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json", "x-kantado-user": user }, body: JSON.stringify({ clientOrderId: crypto.randomUUID(), channel: mode, paymentMethod: method, lines }) });
    const d = await r.json(); if (!r.ok) return setError(d.error);
    setOrder(d.order); setCart({});
  }
  return <main>
    <header className="top"><div><strong>KANTADO</strong><span>{mode === "kiosko" ? " Quiosco" : " TPV"}</span></div>
      <div><button onClick={() => setLang("es")}>ES</button> <button onClick={() => setLang("en")}>EN</button></div></header>
    <h1>{lang === "es" ? "¿Qué te apetece?" : "What would you like?"}</h1>
    {error && <p className="error">{error}</p>}
    {order && <section className="success"><h2>{lang === "es" ? "Pedido confirmado" : "Order confirmed"}</h2><p className="code">{order.pickupCode}</p><p>{formatMoney(order.totalCents, lang)} · {order.payment.status.replaceAll("_", " ")}</p></section>}
    <section className="grid">{menu.map(m => <article className="card" key={m.id}>
      <h2>{m.name[lang]}</h2><p>{m.description[lang]}</p>
      <p className="muted">{m.allergens.length ? `${lang === "es" ? "Alérgenos" : "Allergens"}: ${m.allergens.join(", ")}` : lang === "es" ? "Sin alérgenos declarados" : "No declared allergens"}</p>
      <div className="row"><strong>{formatMoney(m.priceCents, lang)}</strong><span>
        <button aria-label="Quitar" onClick={() => setCart(c => ({ ...c, [m.id]: Math.max(0, (c[m.id] || 0) - 1) }))}>−</button>
        <b> {cart[m.id] || 0} </b>
        <button aria-label="Añadir" onClick={() => setCart(c => ({ ...c, [m.id]: (c[m.id] || 0) + 1 }))}>+</button></span></div>
    </article>)}</section>
    <footer className="paybar"><strong>Total {formatMoney(total, lang)}</strong>
      <button disabled={!total} onClick={() => pay("tarjeta_simulada")}>{lang === "es" ? "Pagar tarjeta simulada" : "Pay simulated card"}</button>
      {mode === "tpv" && <button disabled={!total} onClick={() => pay("efectivo")}>Efectivo</button>}
    </footer>
  </main>;
}
