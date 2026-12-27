"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatMoney, type MenuItem, type Order } from "@/lib/domain";
export default function OrderApp({ mode }: { mode: "kiosko" | "tpv" }) {
  const [menu, setMenu] = useState<MenuItem[]>([]); const [cart, setCart] = useState<Record<string, number>>({});
  const [lang, setLang] = useState<"es" | "en">("es"); const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState(""); const [needLogin, setNeedLogin] = useState(false); const [deviceCode, setDeviceCode] = useState("");
  const [discount, setDiscount] = useState("0"); const [discountReason, setDiscountReason] = useState(""); const [approverPin, setApproverPin] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/menu"); const d = await r.json();
    if (r.status === 401) { setNeedLogin(true); return; }
    if (!r.ok) { setError(d.error); return; } setNeedLogin(false); setMenu(d.menu || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const subtotal = useMemo(() => menu.reduce((s, m) => s + m.priceCents * (cart[m.id] || 0), 0), [menu, cart]);
  const discountBps = Math.round(Number(discount || 0) * 100);
  const total = subtotal - Math.round(subtotal * discountBps / 10000);
  async function deviceLogin() {
    const r = await fetch("/api/auth/device", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: deviceCode }) });
    const d = await r.json(); if (!r.ok) return setError(d.error); load();
  }
  async function pay(method: "tarjeta_simulada" | "efectivo") {
    setError(""); const lines = Object.entries(cart).filter(([, q]) => q > 0).map(([itemId, qty]) => ({ itemId, qty }));
    const r = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientOrderId: crypto.randomUUID(), channel: mode, paymentMethod: method, lines, discountPercentBps: mode === "tpv" ? discountBps : 0, discountReason, approverPin }) });
    const d = await r.json(); if (!r.ok) return setError(d.error);
    setOrder(d.order); setCart({}); load();
  }
  if (needLogin) return <main><h1>{mode === "kiosko" ? "Quiosco" : "TPV"}</h1>{error && <p className="error">{error}</p>}
    {mode === "kiosko" ? <section className="card"><h2>Código del quiosco</h2><label>Código<input inputMode="numeric" type="password" value={deviceCode} onChange={e => setDeviceCode(e.target.value)} /></label><button onClick={deviceLogin}>Activar quiosco</button><p className="muted">Demo: 9999</p></section>
    : <section className="card"><p>Entra como caja o gerente.</p><a href="/login?next=/tpv">Entrar</a></section>}</main>;
  return <main>
    <header className="top"><div><strong>KANTADO</strong><span>{mode === "kiosko" ? " Quiosco" : " TPV"}</span></div><div><button onClick={() => setLang("es")}>ES</button> <button onClick={() => setLang("en")}>EN</button></div></header>
    <h1>{lang === "es" ? "¿Qué te apetece?" : "What would you like?"}</h1>
    {error && <p className="error">{error}</p>}
    {order && <section className="success"><h2>{lang === "es" ? "Pedido confirmado" : "Order confirmed"}</h2><p className="code">{order.pickupCode}</p>
      <p>Ticket {order.ticketNumber} · {formatMoney(order.totalCents, lang)} · {order.payment.status.replaceAll("_", " ")}</p>
      <a href={`/api/ticket?id=${order.id}`} target="_blank">Ver / imprimir ticket</a></section>}
    <section className="grid">{menu.map(m => <article className="card" key={m.id}><h2>{m.name[lang]}</h2><p>{m.description[lang]}</p>
      <p className="muted">{m.allergens.length ? `${lang === "es" ? "Alérgenos" : "Allergens"}: ${m.allergens.join(", ")}` : lang === "es" ? "Sin alérgenos declarados" : "No declared allergens"}</p>
      <div className="row"><strong>{formatMoney(m.priceCents, lang)}</strong><span><button aria-label="Quitar" onClick={() => setCart(c => ({ ...c, [m.id]: Math.max(0, (c[m.id] || 0) - 1) }))}>−</button><b> {cart[m.id] || 0} </b><button aria-label="Añadir" onClick={() => setCart(c => ({ ...c, [m.id]: (c[m.id] || 0) + 1 }))}>+</button></span></div></article>)}</section>
    {mode === "tpv" && <section className="card"><h2>Descuento auditado</h2>
      <label>Descuento %<input inputMode="decimal" value={discount} onChange={e => setDiscount(e.target.value)} /></label>
      <label>Motivo<input value={discountReason} onChange={e => setDiscountReason(e.target.value)} /></label>
      <label>PIN encargado/gerente si pasa de tu límite<input inputMode="numeric" type="password" value={approverPin} onChange={e => setApproverPin(e.target.value)} /></label>
      <p className="muted">Caja hasta 10% sola. Más, PIN de encargada/gerente y queda auditado.</p></section>}
    <footer className="paybar"><strong>Total {formatMoney(total, lang)}</strong>
      <button disabled={!subtotal} onClick={() => pay("tarjeta_simulada")}>{lang === "es" ? "Pagar tarjeta simulada" : "Pay simulated card"}</button>
      {mode === "tpv" && <button disabled={!subtotal} onClick={() => pay("efectivo")}>Efectivo</button>}</footer>
  </main>;
}
