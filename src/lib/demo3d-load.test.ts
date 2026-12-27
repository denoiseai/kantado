import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Regresión 2026-12-27: /demo-3d caía en el error boundary en navegador real
// con «Cannot access 'viewportAspect' before initialization»: resize() se
// llamaba antes de declarar la variable que asigna. HTTP 200 no lo detectaba.
describe("carga demo 3D", () => {
  it("viewportAspect se declara antes de la primera llamada a resize()", () => {
    const source = readFileSync(new URL("../components/Demo3D.tsx", import.meta.url), "utf8");
    const declaration = source.indexOf("let viewportAspect");
    const firstResizeCall = source.indexOf("\n    resize();");
    expect(declaration).toBeGreaterThan(-1);
    expect(firstResizeCall).toBeGreaterThan(declaration);
  });
});
