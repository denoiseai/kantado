import { currentUser, jsonError, publicUser } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { return Response.json({ user: publicUser(await currentUser(req)) }); } catch (e) { return jsonError(e); } }
