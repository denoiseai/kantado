import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
export function hashSecret(secret: string, salt = "kantado-demo-salt") { return `${salt}:${scryptSync(secret, salt, 32).toString("hex")}`; }
export function verifySecret(secret: string, stored?: string) {
  if (!stored) return false;
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const a = Buffer.from(hashSecret(secret, salt).split(":")[1], "hex");
  const b = Buffer.from(hex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
const secret = () => process.env.SESSION_SECRET || "kantado-dev-secret-cambiar-en-produccion";
export function makeSession(userId: string) {
  const payload = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 12 * 3600_000 })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
export function readSession(token?: string | null): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(sig); const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const data = JSON.parse(Buffer.from(payload, "base64url").toString()); return data.exp > Date.now() ? data.userId : null; } catch { return null; }
}
export const SESSION_COOKIE = "kantado_session";
export function sessionCookie(token: string) { return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${12 * 3600}`; }
export function cookieFrom(req: Request) {
  const raw = req.headers.get("cookie") || "";
  return raw.split(";").map((x) => x.trim()).find((x) => x.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1) ?? null;
}
