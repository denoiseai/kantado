export type PlanningSession = { id?: string; role?: string; tenantId?: string } | null | undefined;

/** Solo los quioscos ficticios de la demo pueden cambiar a su admin demo. */
export function demoAdminEmailForPlanning(user: PlanningSession): string | null {
  if (user?.id === "quiosco-demo" && user.tenantId === "tenant-demo") return "admin@kantado.local";
  if (user?.id === "quiosco-simulacion" && user.tenantId === "tenant-simulacion") return "admin@simulacion.kantado.local";
  return null;
}

export function planningAccessMessage(user: PlanningSession): string {
  if (user?.role === "quiosco") return "Estás en modo quiosco. La planificación es para el personal.";
  if (user?.role) return "Esta sesión no puede ver la planificación. Entra como personal.";
  return "Entra como personal para ver la planificación.";
}
