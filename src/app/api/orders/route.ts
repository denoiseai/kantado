import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { const u = await currentUser(req); return Response.json({ orders: await store().orders(u) }); } catch (e) { return jsonError(e); } }
export async function POST(req: Request) { try { const u = await currentUser(req); return Response.json({ order: await store().createOrder(u, await req.json()) }); } catch (e) { return jsonError(e); } }
