import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { return Response.json({ audits: await store().audits(await currentUser(req)) }); } catch (e) { return jsonError(e); } }
