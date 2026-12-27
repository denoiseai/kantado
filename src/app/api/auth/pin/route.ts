import { makeSession, sessionCookie, verifySecret } from "@/lib/auth";
import { jsonError, publicUser, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const { userId, pin } = await req.json();
    const user = userId ? await store().userById(String(userId)) : null;
    if (!user || user.role === "quiosco" || !verifySecret(String(pin || ""), user.pinHash)) throw new Error("Empleado o PIN no válido");
    return Response.json({ user: publicUser(user) }, { headers: { "set-cookie": sessionCookie(makeSession(user.id)) } });
  } catch (e) { return jsonError(e); }
}
