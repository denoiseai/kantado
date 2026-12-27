import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { return Response.json(await store().inventory(await currentUser(req))); } catch (e) { return jsonError(e); } }
export async function POST(req: Request) { try { const u = await currentUser(req); return Response.json({ ingredient: await store().adjustStock(u, await req.json()) }); } catch (e) { return jsonError(e); } }
