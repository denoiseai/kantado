"use client";
import { useState } from "react";
export default function Login() {
  const [email, setEmail] = useState("gerente@kantado.local"); const [password, setPassword] = useState("");
  const [userId, setUserId] = useState("caja-demo"); const [pin, setPin] = useState(""); const [error, setError] = useState("");
  async function go(url: string, body: object) {
    setError(""); const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json(); if (!r.ok) return setError(d.error);
    const next = new URLSearchParams(location.search).get("next") || "/";
    location.href = next.startsWith("/") ? next : "/";
  }
  return <main><h1>Entrar en KANTADO</h1>{error && <p className="error">{error}</p>}
    <section className="card"><h2>Dueño o gerente</h2>
      <label>Correo<input value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button onClick={() => go("/api/auth/login", { email, password })}>Entrar</button>
      <p className="muted">Para probar todo sin cambiar de usuario: admin@kantado.local / kantado123 (admin demo, solo restaurante ficticio). Gerente: gerente@kantado.local / kantado123 · Admin simulación 3D: admin@simulacion.kantado.local / kantado123</p></section>
    <section className="card"><h2>Empleado con PIN</h2>
      <label>Empleado<select value={userId} onChange={e => setUserId(e.target.value)}>
        <option value="caja-demo">Caja</option><option value="cocina-demo">Cocina</option><option value="camarero-demo">Camarero</option><option value="encargado-demo">Encargada</option><option value="cocina-simulacion">Cocina simulación 3D</option><option value="caja-simulacion">Caja simulación 3D</option></select></label>
      <label>PIN<input inputMode="numeric" type="password" value={pin} onChange={e => setPin(e.target.value)} /></label>
      <button onClick={() => go("/api/auth/pin", { userId, pin })}>Entrar con PIN</button>
      <p className="muted">PIN demo: caja 1111 · cocina 2222 · camarero 3333 · encargada 4444</p></section>
  </main>;
}
