import {
  clientIp, exchangeCode, exchangeRefresh, noStoreJson, OAuthError,
  oauthErrorResponse, oauthStore, publicOrigin, rateLimited,
} from "@/lib/oauth";
import { store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    if (rateLimited(`token:${clientIp(req)}`, 60)) return noStoreJson({ error: "temporarily_unavailable", error_description: "Demasiadas peticiones" }, 429);
    const params = new URLSearchParams(await req.text());
    const grant = params.get("grant_type");
    const origin = publicOrigin(req);
    const result = grant === "authorization_code"
      ? await exchangeCode(oauthStore(), params, req.headers.get("authorization"), origin)
      : grant === "refresh_token"
        ? await exchangeRefresh(oauthStore(), params, req.headers.get("authorization"), origin)
        : (() => { throw new OAuthError("unsupported_grant_type", "Solo authorization_code y refresh_token"); })();
    const user = await store().userById(result.identity.userId);
    if (user) await store().recordAudit(user, "oauth_token", `Token MCP gerente emitido (${grant}) · scopes ${result.identity.scopes.join(" ")}`);
    return noStoreJson(result.tokens);
  } catch (e) { return oauthErrorResponse(e); }
}
