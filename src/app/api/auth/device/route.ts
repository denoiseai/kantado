import { makeSession, sessionCookie, verifySecret } from "@/lib/auth";
import { jsonError, publicUser, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const { code } = await req.json();
    const user = await store().userById("quiosco-demo");
    if (!user || !verifySecret(String(code || ""), user.pinHash)) throw new Error("Código de quiosco no válido");
    return Response.json({ user: publicUser(user) }, { headers: { "set-cookie": sessionCookie(makeSession(user.id)) } });
  } catch (e) { return jsonError(e); }
}
