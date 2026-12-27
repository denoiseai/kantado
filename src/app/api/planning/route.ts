import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const date = new URL(req.url).searchParams.get("date") || undefined;
    return Response.json(await store().planning(await currentUser(req), date));
  } catch (e) { return jsonError(e); }
}
export async function POST(req: Request) {
  try {
    const user = await currentUser(req);
    const body = await req.json();
    if (body.action === "settings") return Response.json({ settings: await store().savePlanSettings(user, body.settings ?? {}) });
    if (body.action === "task") return Response.json({ task: await store().upsertPlanTask(user, body.task ?? {}) });
    if (body.action === "confirm") return Response.json({ task: await store().confirmPlanTask(user, String(body.taskId || ""), body.status, body.note) });
    if (body.action === "incident") return Response.json({ incident: await store().createIncident(user, body.incident ?? {}) });
    if (body.action === "resolve-incident") return Response.json({ incident: await store().resolveIncident(user, String(body.incidentId || ""), body.note) });
    if (body.action === "supplier-task") return Response.json(await store().createSupplierTask(user));
    throw new Error("Acción de planificación no válida");
  } catch (e) { return jsonError(e); }
}
