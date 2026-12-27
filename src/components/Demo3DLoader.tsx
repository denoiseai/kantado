"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";

const Demo3D = dynamic(() => import("./Demo3D"), {
  ssr: false,
  loading: () => (
    <div className="demo3d-fallback" role="status">
      <strong>Cargando restaurante 3D…</strong>
      <p>En móvil entra solo en modo ligero.</p>
    </div>
  ),
});

class Demo3DErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    // El error real a consola: sin esto un fallo de código se disfraza de memoria.
    console.error("KANTADO 3D no ha cargado:", error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="demo3d-fallback" role="alert">
        <strong>No se ha podido cargar el 3D</strong>
        <p>Puede ser memoria del móvil. Prueba en modo ligero.</p>
        <div>
          <a href="/demo-3d?ligero=1">Reintentar en modo ligero</a>
          <a href="/demo-3d">Reintentar normal</a>
        </div>
      </div>
    );
  }
}

export default function Demo3DLoader() {
  return (
    <Demo3DErrorBoundary>
      <Demo3D />
    </Demo3DErrorBoundary>
  );
}
