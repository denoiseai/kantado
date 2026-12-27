import { makeSession, sessionCookie, verifySecret } from "@/lib/auth";
import { jsonError, publicUser, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    const user = email ? await store().userByEmail(String(email)) : null;
    if (!user || !["dueno", "gerente"].includes(user.role) || !verifySecret(String(password || ""), user.passwordHash)) throw new Error("Correo o contraseña no válidos");
    return Response.json({ user: publicUser(user) }, { headers: { "set-cookie": sessionCookie(makeSession(user.id)) } });
  } catch (e) { return jsonError(e); }
}
