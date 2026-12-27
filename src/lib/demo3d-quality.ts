export type Demo3DQuality = {
  lite: boolean;
  pixelRatio: number;
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  targetFps: number;
  labelCanvasWidth: number;
  monitorCanvasWidth: number;
  monitorIntervalSeconds: number;
  panelIntervalSeconds: number;
  reason: string;
};

export type Demo3DDeviceHints = {
  width: number;
  devicePixelRatio?: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
  coarsePointer?: boolean;
  forced?: "lite" | "full" | null;
};

export function chooseDemo3DQuality(hints: Demo3DDeviceHints): Demo3DQuality {
  const reasons: string[] = [];
  if (hints.forced === "lite") reasons.push("modo ligero pedido");
  if (hints.width <= 820) reasons.push("pantalla móvil");
  if (hints.coarsePointer && hints.width <= 1024) reasons.push("pantalla táctil pequeña");
  if (hints.deviceMemory !== undefined && hints.deviceMemory <= 4) reasons.push("poca memoria");
  if (hints.hardwareConcurrency !== undefined && hints.hardwareConcurrency <= 4) reasons.push("pocos núcleos");
  if (hints.saveData) reasons.push("ahorro de datos");
  const lite = hints.forced === "full" ? false : reasons.length > 0;
  return lite
    ? {
        lite: true,
        pixelRatio: 1,
        antialias: false,
        shadows: false,
        shadowMapSize: 0,
        targetFps: 30,
        labelCanvasWidth: 256,
        monitorCanvasWidth: 512,
        monitorIntervalSeconds: 1,
        panelIntervalSeconds: 0.5,
        reason: reasons.join(", ") || "modo ligero",
      }
    : {
        lite: false,
        pixelRatio: Math.min(hints.devicePixelRatio || 1, 1.5),
        antialias: true,
        shadows: true,
        shadowMapSize: 512,
        targetFps: 60,
        labelCanvasWidth: 512,
        monitorCanvasWidth: 1024,
        monitorIntervalSeconds: 0.5,
        panelIntervalSeconds: 0.25,
        reason: "equipo con margen",
      };
}

export function forcedDemo3DQuality(search: string): "lite" | "full" | null {
  const params = new URLSearchParams(search);
  if (params.get("ligero") === "1" || params.get("calidad") === "ligera") return "lite";
  if (params.get("calidad") === "alta") return "full";
  return null;
}
