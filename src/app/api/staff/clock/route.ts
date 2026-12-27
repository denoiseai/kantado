import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) { try { const u = await currentUser(req); return Response.json({ event: await store().clock(u, await req.json()) }); } catch (e) { return jsonError(e); } }
