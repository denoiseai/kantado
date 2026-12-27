import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) { try { const u = await currentUser(req); const { orderId } = await req.json(); return Response.json({ order: await store().advance(u, orderId) }); } catch (e) { return jsonError(e); } }
