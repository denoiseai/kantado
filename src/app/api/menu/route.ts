import { currentUser, jsonError, publicUser, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { const u = await currentUser(req); return Response.json({ user: publicUser(u), menu: await store().menu(u) }); } catch (e) { return jsonError(e); } }
