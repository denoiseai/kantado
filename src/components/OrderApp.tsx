"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatMoney, MENU_EXTRAS, MENU_SIZES, REMOVABLE, type MenuItem, type Order, type OrderModifiers } from "@/lib/domain";
interface CartEntry { key: string; item: MenuItem; qty: number; modifiers: OrderModifiers; unitPriceCents: number; labels: string[] }
const CAT_IMG: Record<string, string> = { "Menús": "/images/cat-menus.svg", "Hamburguesas": "/images/cat-hamburguesas.svg", "Acompañamientos": "/images/cat-acompanamientos.svg", "Bebidas": "/images/cat-bebidas.svg", "Ensaladas": "/images/cat-ensaladas.svg" };
const SUB_IMG: Record<string, string> = { "Clásicos": "/images/sub-clasicos.svg", "Ligeros": "/images/sub-ligeros.svg", "Fritura": "/images/sub-fritura.svg", "Frío": "/images/sub-frio.svg", "Refrescos": "/images/sub-refrescos.svg", "Agua": "/images/sub-agua.svg" };
export default function OrderApp({ mode }: { mode: "kiosko" | "tpv" }) {
  const [menu, setMenu] = useState<MenuItem[]>([]); const [cart, setCart] = useState<CartEntry[]>([]);
  const [lang, setLang] = useState<"es" | "en">("es"); const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState(""); const [needLogin, setNeedLogin] = useState(false); const [deviceCode, setDeviceCode] = useState("");
  const [paying, setPaying] = useState(false); const clientOrderId = useRef<string | null>(null);
  const [discount, setDiscount] = useState("0"); const [discountReason, setDiscountReason] = useState(""); const [approverPin, setApproverPin] = useState("");
  const [category, setCategory] = useState("Menús"); const [subcategory, setSubcategory] = useState("Todas");
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [size, setSize] = useState<"mediano" | "grande">("mediano"); const [drink, setDrink] = useState<"refresco" | "agua">("refresco");
  const [extras, setExtras] = useState<string[]>([]); const [remove, setRemove] = useState<string[]>([]); const [qty, setQty] = useState(1);
  const load = useCallback(async () => {
    const r = await fetch("/api/menu"); const d = await r.json();
    if (r.status === 401) { setNeedLogin(true); return; }
    if (!r.ok) { setError(d.error); return; } setNeedLogin(false); setMenu(d.menu || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const categories = useMemo(() => [...new Set(menu.map(m => m.category || "Otros"))], [menu]);
  const subcategories = useMemo(() => ["Todas", ...new Set(menu.filter(m => (m.category || "Otros") === category).map(m => m.subcategory || "General"))], [menu, category]);
  const products = menu.filter(m => (m.category || "Otros") === category && (subcategory === "Todas" || (m.subcategory || "General") === subcategory));
  const subtotal = useMemo(() => cart.reduce((s, e) => s + e.unitPriceCents * e.qty, 0), [cart]);
  const discountBps = Math.round(Number(discount || 0) * 100);
  const total = subtotal - Math.round(subtotal * discountBps / 10000);
  const configPrice = selected ? selected.priceCents + (selected.isMenu ? MENU_SIZES[size].deltaCents : 0) + extras.reduce((s, e) => s + MENU_EXTRAS[e].priceCents, 0) : 0;
  async function deviceLogin() {
    const r = await fetch("/api/auth/device", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: deviceCode }) });
    const d = await r.json(); if (!r.ok) return setError(d.error); load();
  }
  function openProduct(m: MenuItem) { if (!m.available || paying) return; setSelected(m); setSize("mediano"); setDrink("refresco"); setExtras([]); setRemove([]); setQty(1); }
  function addToCart() {
    if (!selected) return;
    const modifiers: OrderModifiers = { ...(selected.isMenu ? { size, drink } : {}), ...(extras.length ? { extras } : {}), ...(remove.length ? { remove } : {}) };
    const labels = [...(selected.isMenu ? [`${lang === "es" ? "Tamaño" : "Size"} ${MENU_SIZES[size].label[lang]}`, `${lang === "es" ? "Bebida" : "Drink"}: ${drink}`] : []), ...extras.map(e => `+ ${MENU_EXTRAS[e].label[lang]}`), ...remove.map(r => REMOVABLE[r].label[lang])];
    const key = selected.id + JSON.stringify(modifiers);
    clientOrderId.current = null;
    setCart(c => { const found = c.find(e => e.key === key); if (found) return c.map(e => e.key === key ? { ...e, qty: e.qty + qty } : e); return [...c, { key, item: selected, qty, modifiers, unitPriceCents: configPrice, labels }]; });
    setSelected(null);
  }
  async function pay(method: "tarjeta_simulada" | "efectivo") {
    if (paying) return; setPaying(true); setError("");
    try {
      const lines = cart.map(e => ({ itemId: e.item.id, qty: e.qty, modifiers: e.modifiers }));
      clientOrderId.current ??= crypto.randomUUID();
      const r = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientOrderId: clientOrderId.current, channel: mode, paymentMethod: method, lines, discountPercentBps: mode === "tpv" ? discountBps : 0, discountReason, approverPin }) });
      const d = await r.json(); if (!r.ok) { setError(d.error); return; }
      setOrder(d.order); setCart([]); clientOrderId.current = null; load();
    } catch { setError(lang === "es" ? "No se pudo cobrar. Inténtalo otra vez." : "Payment failed. Try again."); }
    finally { setPaying(false); }
  }
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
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
    <nav aria-label={lang === "es" ? "Categorías" : "Categories"} className="chiprow">
      {categories.map(c => <button key={c} className={c === category ? "chip active" : "chip"} onClick={() => { setCategory(c); setSubcategory("Todas"); }}>
        <img src={CAT_IMG[c] || "/images/cat-menus.svg"} alt="" width={72} height={45} /><span>{c}</span></button>)}
    </nav>
    <nav aria-label={lang === "es" ? "Subcategorías" : "Subcategories"} className="chiprow">
      {subcategories.map(c => <button key={c} className={c === subcategory ? "chip small active" : "chip small"} onClick={() => setSubcategory(c)}>
        {c !== "Todas" && <img src={SUB_IMG[c] || "/images/sub-clasicos.svg"} alt="" width={56} height={35} />}<span>{c}</span></button>)}
    </nav>
    <section className="grid" aria-label={lang === "es" ? "Productos" : "Products"}>{products.map(m => <article className="card product" key={m.id}>
      <img src={m.image || "/images/burger.svg"} alt={m.name[lang]} width={640} height={400} style={{ width: "100%", height: "auto", borderRadius: 12 }} />
      <h2>{m.name[lang]}</h2><p>{m.description[lang]}</p>
      {m.isMenu && m.components && <p className="muted">{m.components.join(" + ")}</p>}
      <p className="muted">{m.allergens.length ? `${lang === "es" ? "Alérgenos" : "Allergens"}: ${m.allergens.join(", ")}` : lang === "es" ? "Sin alérgenos declarados" : "No declared allergens"}</p>
      {!m.available && <p className="error"><strong>{lang === "es" ? "Agotado" : "Sold out"}</strong></p>}
      <div className="row"><strong>{formatMoney(m.priceCents, lang)}{m.isMenu ? (lang === "es" ? " precio cerrado" : " fixed price") : ""}</strong>
      <button disabled={paying || !m.available} onClick={() => openProduct(m)}>{lang === "es" ? "Elegir" : "Choose"}</button></div></article>)}</section>
    {selected && <section className="card config" aria-label={selected.name[lang]}>
      <img src={selected.image || "/images/burger.svg"} alt={selected.name[lang]} width={640} height={400} style={{ width: "100%", maxWidth: 420, height: "auto", borderRadius: 12 }} />
      <h2>{selected.name[lang]}</h2>
      {selected.isMenu && <>
        <h3>{lang === "es" ? "Tamaño" : "Size"}</h3>
        <div className="actions">{(["mediano", "grande"] as const).map(s => <button key={s} className={size === s ? "chip active" : "chip"} onClick={() => setSize(s)}>{MENU_SIZES[s].label[lang]}{MENU_SIZES[s].deltaCents ? ` +${formatMoney(MENU_SIZES[s].deltaCents, lang)}` : ""}</button>)}</div>
        <h3>{lang === "es" ? "Bebida" : "Drink"}</h3>
        <div className="actions">{(["refresco", "agua"] as const).map(d => <button key={d} className={drink === d ? "chip active" : "chip"} onClick={() => setDrink(d)}><img src={`/images/${d}.svg`} alt="" width={56} height={35} />{d === "agua" ? (lang === "es" ? "Agua" : "Water") : (lang === "es" ? "Refresco" : "Soft drink")}</button>)}</div>
      </>}
      <h3>Extras</h3>
      <div className="actions">{Object.entries(MENU_EXTRAS).map(([id, def]) => <button key={id} className={extras.includes(id) ? "chip active" : "chip"} onClick={() => toggle(extras, setExtras, id)}>{def.label[lang]} +{formatMoney(def.priceCents, lang)}</button>)}</div>
      <h3>{lang === "es" ? "Quitar ingredientes" : "Remove ingredients"}</h3>
      <div className="actions">{Object.entries(REMOVABLE).map(([id, def]) => <button key={id} className={remove.includes(id) ? "chip active" : "chip"} onClick={() => toggle(remove, setRemove, id)}>{def.label[lang]}</button>)}</div>
      <div className="row"><span><button aria-label="Quitar uno" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><b> {qty} </b><button aria-label="Añadir uno" onClick={() => setQty(Math.min(50, qty + 1))}>+</button></span>
      <strong>{formatMoney(configPrice * qty, lang)}</strong></div>
      <div className="actions"><button onClick={addToCart}>{lang === "es" ? "Añadir al pedido" : "Add to order"}</button><button onClick={() => setSelected(null)}>{lang === "es" ? "Cancelar" : "Cancel"}</button></div>
    </section>}
    {cart.length > 0 && <section className="card"><h2>{lang === "es" ? "Tu pedido" : "Your order"}</h2>
      {cart.map(e => <div className="row" key={e.key}><span><img src={e.item.image || "/images/burger.svg"} alt="" width={64} height={40} /> {e.qty} × {e.item.name[lang]}{e.labels.length ? <small className="muted"> · {e.labels.join(" · ")}</small> : null}</span>
        <span><strong>{formatMoney(e.unitPriceCents * e.qty, lang)}</strong> <button disabled={paying} aria-label={`Quitar ${e.item.name[lang]}`} onClick={() => { clientOrderId.current = null; setCart(c => c.filter(x => x.key !== e.key)); }}>✕</button></span></div>)}
    </section>}
    {mode === "tpv" && <section className="card"><h2>Descuento auditado</h2>
      <label>Descuento %<input inputMode="decimal" value={discount} onChange={e => setDiscount(e.target.value)} /></label>
      <label>Motivo<input value={discountReason} onChange={e => setDiscountReason(e.target.value)} /></label>
      <label>PIN encargado/gerente si pasa de tu límite<input inputMode="numeric" type="password" value={approverPin} onChange={e => setApproverPin(e.target.value)} /></label>
      <p className="muted">Caja hasta 10% sola. Más, PIN de encargada/gerente y queda auditado.</p></section>}
    <footer className="paybar"><strong>Total {formatMoney(total, lang)}</strong>
      <button disabled={!subtotal || paying} onClick={() => pay("tarjeta_simulada")}>{paying ? (lang === "es" ? "Cobrando…" : "Paying…") : (lang === "es" ? "Pagar tarjeta simulada" : "Pay simulated card")}</button>
      {mode === "tpv" && <button disabled={!subtotal || paying} onClick={() => pay("efectivo")}>{paying ? "Cobrando…" : "Efectivo"}</button>}</footer>
  </main>;
}
