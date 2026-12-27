import { clientIp, noStoreJson, oauthErrorResponse, oauthStore, rateLimited, registerClient } from "@/lib/oauth";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    if (rateLimited(`register:${clientIp(req)}`, 20)) return noStoreJson({ error: "temporarily_unavailable", error_description: "Demasiados registros, espera un minuto" }, 429);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return noStoreJson(await registerClient(oauthStore(), body), 201);
  } catch (e) { return oauthErrorResponse(e); }
}
