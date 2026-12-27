"use client";
import { useCallback, useEffect, useState } from "react";
import { formatMoney } from "@/lib/domain";
type Ingredient = { id: string; name: string; unit: string; stockMilli: number; minMilli: number };
export default function Admin() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]); const [menu, setMenu] = useState<{ id: string; name: { es: string }; available: boolean }[]>([]);
  const [cash, setCash] = useState<{ open: { floatCents: number; openedAt: string } | null; closed: { id: string; countedCents: number; expectedCents: number; differenceCents: number; closedAt: string }[] }>({ open: null, closed: [] });
  const [audits, setAudits] = useState<{ id: string; type: string; detail: string; at: string }[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({}); const [reason, setReason] = useState(""); const [money, setMoney] = useState("50");
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/stock"); if (r.status === 401) { location.href = "/login?next=/admin"; return; }
    const d = await r.json(); if (!r.ok) { setError(d.error); return; } setIngredients(d.ingredients); setMenu(d.menu);
    const c = await fetch("/api/cash"); if (c.ok) setCash(await c.json());
    const a = await fetch("/api/audits"); if (a.ok) setAudits((await a.json()).audits);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function adjust(id: string, type: "entrada" | "merma") {
    setError(""); const qty = Number(amounts[id] || 0);
    const r = await fetch("/api/stock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ingredientId: id, type, deltaMilli: Math.round(qty * 1000) * (type === "merma" ? -1 : 1), reason }) });
    const d = await r.json(); if (!r.ok) setError(d.error); else setNotice("Stock guardado"); load();
  }
  async function cashAction(action: "abrir" | "cerrar") {
    setError(""); const cents = Math.round(Number(money) * 100);
    const r = await fetch("/api/cash", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action === "abrir" ? { action, floatCents: cents } : { action, countedCents: cents }) });
    const d = await r.json(); if (!r.ok) setError(d.error); else setNotice(action === "abrir" ? "Caja abierta" : `Caja cerrada. Diferencia ${formatMoney(d.session.differenceCents)}`); load();
  }
  return <main><header className="top"><strong>KANTADO Admin</strong><a href="/">Inicio</a></header>
    {error && <p className="error">{error}</p>}{notice && <p className="success">{notice}</p>}
    <h2>Stock y 86</h2><p>{menu.map(m => `${m.name.es}: ${m.available ? "hay" : "86 sin stock"}`).join(" · ")}</p>
    <label>Motivo entrada/merma<input value={reason} onChange={e => setReason(e.target.value)} placeholder="Proveedor, caducado, roto…" /></label>
    <section className="grid">{ingredients.map(i => <article className="card" key={i.id}><strong>{i.name}</strong>
      <p>{i.stockMilli / 1000} {i.unit}{i.stockMilli <= i.minMilli ? " · bajo mínimo" : ""}</p>
      <input inputMode="decimal" placeholder={`Cantidad ${i.unit}`} value={amounts[i.id] || ""} onChange={e => setAmounts(a => ({ ...a, [i.id]: e.target.value }))} />
      <div className="actions"><button onClick={() => adjust(i.id, "entrada")}>Entrada</button><button onClick={() => adjust(i.id, "merma")}>Merma</button></div></article>)}</section>
    <h2>Caja ciega</h2><section className="card">
      <p>{cash.open ? `Abierta desde ${new Date(cash.open.openedAt).toLocaleString("es-ES")} · fondo ${formatMoney(cash.open.floatCents)}. Lo esperado no se enseña hasta cerrar.` : "Caja cerrada"}</p>
      <label>{cash.open ? "Dinero contado al cerrar (€)" : "Fondo inicial (€)"}<input inputMode="decimal" value={money} onChange={e => setMoney(e.target.value)} /></label>
      <button onClick={() => cashAction(cash.open ? "cerrar" : "abrir")}>{cash.open ? "Cerrar y arquear" : "Abrir caja"}</button>
      {cash.closed.map(c => <p key={c.id}>{new Date(c.closedAt).toLocaleString("es-ES")} · contado {formatMoney(c.countedCents)} · esperado {formatMoney(c.expectedCents)} · diferencia {formatMoney(c.differenceCents)}</p>)}
    </section>
    <h2>Auditoría</h2><section className="card">{audits.length ? audits.map(a => <p key={a.id}>{new Date(a.at).toLocaleString("es-ES")} · <strong>{a.type}</strong> · {a.detail}</p>) : <p>Sin movimientos auditados.</p>}</section>
  </main>;
}
