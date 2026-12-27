import { describe, expect, it } from "vitest";
import { demoAdminEmailForPlanning, planningAccessMessage } from "./planning-access";
import { jsonError } from "./server";

describe("entrada a planificación sin permiso", () => {
  it("quiosco demo cambia a su admin demo", () => {
    expect(demoAdminEmailForPlanning({ id: "quiosco-demo", role: "quiosco", tenantId: "tenant-demo" })).toBe("admin@kantado.local");
    expect(planningAccessMessage({ role: "quiosco" })).toContain("modo quiosco");
  });
  it("quiosco simulación cambia a admin simulación", () => {
    expect(demoAdminEmailForPlanning({ id: "quiosco-simulacion", role: "quiosco", tenantId: "tenant-simulacion" })).toBe("admin@simulacion.kantado.local");
  });
  it("una sesión real sin permiso solo pide login", () => {
    expect(demoAdminEmailForPlanning({ id: "quiosco-real", role: "quiosco", tenantId: "tenant-real" })).toBeNull();
    expect(planningAccessMessage(null)).toContain("Entra como personal");
  });
  it("sin permiso es 403 y sin sesión es 401", async () => {
    expect(jsonError(new Error("Sin permiso: quiosco no puede plan:read")).status).toBe(403);
    expect(jsonError(new Error("Entra primero")).status).toBe(401);
  });
});
