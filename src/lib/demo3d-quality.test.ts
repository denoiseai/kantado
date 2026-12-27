import { describe, expect, it } from "vitest";
import { chooseDemo3DQuality, forcedDemo3DQuality } from "./demo3d-quality";

describe("calidad demo 3D", () => {
  it("móvil entra en ligero: DPR 1, sin sombras ni antialias, 30 fps", () => {
    const quality = chooseDemo3DQuality({ width: 412, devicePixelRatio: 2.625, coarsePointer: true });
    expect(quality).toMatchObject({ lite: true, pixelRatio: 1, antialias: false, shadows: false, targetFps: 30 });
  });

  it("equipo justo también baja calidad aunque la pantalla sea grande", () => {
    expect(chooseDemo3DQuality({ width: 1440, deviceMemory: 4 }).lite).toBe(true);
    expect(chooseDemo3DQuality({ width: 1440, saveData: true }).lite).toBe(true);
  });

  it("escritorio con margen conserva calidad, con DPR máximo 1,5", () => {
    const quality = chooseDemo3DQuality({ width: 1440, devicePixelRatio: 2, hardwareConcurrency: 8, deviceMemory: 8 });
    expect(quality).toMatchObject({ lite: false, pixelRatio: 1.5, shadows: true, shadowMapSize: 512 });
  });

  it("la URL puede forzar ligero o alta", () => {
    expect(forcedDemo3DQuality("?ligero=1")).toBe("lite");
    expect(forcedDemo3DQuality("?calidad=alta")).toBe("full");
    expect(forcedDemo3DQuality("")).toBeNull();
  });
});
