import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { return Response.json(await store().cash(await currentUser(req))); } catch (e) { return jsonError(e); } }
export async function POST(req: Request) {
  try {
    const u = await currentUser(req); const body = await req.json();
    if (body.action === "abrir") return Response.json({ session: await store().openCash(u, body.floatCents) });
    if (body.action === "cerrar") return Response.json({ session: await store().closeCash(u, body.countedCents) });
    throw new Error("Acción de caja no válida");
  } catch (e) { return jsonError(e); }
}
