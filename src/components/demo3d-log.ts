import {
  bottleneckRecommendations, classifyLogEvent, formatClock, formatDayClock, formatEuro,
  logToCsv, logToJson, logToMarkdown,
  type DemoBins, type DemoLogEvent, type DemoLogSummary, type DemoStation, type Profitability, type ProfitAssumptions,
} from "@/lib/demo3d";

export type DemoLogState = {
  elapsed: number; salesCents: number; served: number; active: number;
  averageWaitSeconds: number; dirtyTables: number; bins: DemoBins; wasteKg: number;
  dayPhase?: string; dayComplete?: boolean; tasksDone?: number; tasksTotal?: number; tasksCurrent?: string[];
  staffSchedule?: string; cashCents?: number; cardCents?: number; onlineCents?: number; stockFinal?: string[];
  profitability?: Profitability; profitAssumptions?: ProfitAssumptions;
};

export function createDemoLog(getState: () => DemoLogState) {
  const logEvents: DemoLogEvent[] = [];
  let lastLoggedEvent = "";
  let laneFullCount = 0;
  let missingSupplyCount = 0;
  let helpMoves = 0;
  let queueSampleTimer = 0;
  const queueSamples: Record<DemoStation, number[]> = { parrilla: [], montaje: [], fritos: [] };
  const pushLog = (detail: string, type = classifyLogEvent(detail)) => {
    if (!detail || detail === lastLoggedEvent) return;
    lastLoggedEvent = detail;
    logEvents.push({ t: getState().elapsed, type, detail });
    if (logEvents.length > 20000) logEvents.splice(0, logEvents.length - 20000);
    if (/carril.*lleno/i.test(detail)) laneFullCount += 1;
    if (/^Falta |^Sin .* ni en almacén/i.test(detail)) missingSupplyCount += 1;
  };
  const buildSummary = (): DemoLogSummary => ({
    salesCents: getState().salesCents, served: getState().served,
    active: getState().active,
    averageWaitSeconds: getState().averageWaitSeconds,
    stationQueues: (["parrilla", "montaje", "fritos"] as DemoStation[]).reduce((acc, station) => {
      const samples = queueSamples[station];
      acc[station] = {
        max: samples.length ? Math.max(...samples) : 0,
        average: samples.length ? samples.reduce((sum, value) => sum + value, 0) / samples.length : 0,
      };
      return acc;
    }, {} as DemoLogSummary["stationQueues"]),
    laneFull: laneFullCount,
    missingSupply: missingSupplyCount,
    dirtyTables: getState().dirtyTables,
    bins: { ...getState().bins },
    wasteKg: getState().wasteKg,
    helpMoves,
    dayPhase: getState().dayPhase, dayClock: formatDayClock(getState().elapsed), dayComplete: getState().dayComplete,
    tasksDone: getState().tasksDone, tasksTotal: getState().tasksTotal, tasksCurrent: getState().tasksCurrent,
    staffSchedule: getState().staffSchedule, cashCents: getState().cashCents, cardCents: getState().cardCents,
    onlineCents: getState().onlineCents, stockFinal: getState().stockFinal,
    profitability: getState().profitability,
    profitAssumptions: getState().profitAssumptions,
  });
  const downloadLog = (format: "md" | "csv" | "json") => {
    void (async () => {
    pushLog(`Registro descargado en ${format.toUpperCase()}`, "registro");
    const summary = buildSummary();
    let real: { orders?: unknown[]; audits?: { at: string; type: string; detail: string }[]; salesCents?: number; active?: number } | undefined;
    try {
      const response = await fetch("/api/simulation");
      if (response.ok) real = await response.json();
    } catch { /* log local si no hay red */ }
    const realEvents: DemoLogEvent[] = (real?.audits ?? []).slice().reverse().map((audit) => ({
      t: getState().elapsed, type: `real-${audit.type}`, detail: `${audit.at} · ${audit.detail}`,
    }));
    const allEvents = [...logEvents, ...realEvents];
    let content = format === "md" ? logToMarkdown(allEvents, summary)
      : format === "csv" ? logToCsv(allEvents) : logToJson(allEvents, summary);
    if (real && format === "md") {
      content += `\n## Tenant simulación (datos reales Mongo)\n\n- Tenant: tenant-simulacion / local-simulacion\n- Pedidos reales: ${real.orders?.length ?? 0}\n- Activos: ${real.active ?? 0}\n- Ventas simuladas: ${formatEuro(real.salesCents ?? 0)}\n`;
    }
    if (real && format === "json") {
      const parsed = JSON.parse(content);
      parsed.tenantSimulacion = real;
      content = JSON.stringify(parsed, null, 2);
    }
    const blob = new Blob([content], { type: format === "json" ? "application/json" : format === "csv" ? "text/csv" : "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kantado-jornada-12-00-23-30.${format}`;
    link.click();
    URL.revokeObjectURL(url);
    })();
  };
  const copySummary = async () => {
    const summary = buildSummary();
    const text = [
      `KANTADO jornada 12:00-23:30 · ${formatDayClock(getState().elapsed)} ${summary.dayPhase ?? ""} · Ventas ${formatEuro(summary.salesCents)} · Entregados ${summary.served} · En marcha ${summary.active}`,
      `Planificación ${summary.tasksDone ?? 0}/${summary.tasksTotal ?? 0} tareas hechas · ${summary.staffSchedule ?? ""}`,
      `Espera media ${summary.averageWaitSeconds ? formatClock(summary.averageWaitSeconds) : "—"} · Colas máx. parrilla ${summary.stationQueues.parrilla.max}, montaje ${summary.stationQueues.montaje.max}, fritos ${summary.stationQueues.fritos.max}`,
      ...(summary.profitability ? [`Rentabilidad jornada: resultado ${formatEuro(summary.profitability.resultCents)} · ${formatEuro(summary.profitability.resultPerHourCents)}/h · equilibrio ${summary.profitability.breakEvenOrdersPerHour?.toFixed(1).replace(".", ",") ?? "—"} pedidos/h (supuestos editables)`] : []),
      ...bottleneckRecommendations(summary),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text; document.body.appendChild(area); area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  };
  return {
    logEvents, pushLog, buildSummary, downloadLog, copySummary, queueSamples,
    noteHelpMove: () => { helpMoves += 1; },
  };
}
