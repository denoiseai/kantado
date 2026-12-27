import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) { try { const u = await currentUser(req); const { orderId, station } = await req.json(); return Response.json({ order: await store().advance(u, orderId, station ? String(station) : undefined) }); } catch (e) { return jsonError(e); } }
