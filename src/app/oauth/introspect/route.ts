import { noStoreJson, oauthErrorResponse, oauthStore, publicOrigin, sha256, validateAccessToken } from "@/lib/oauth";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const params = new URLSearchParams(await req.text());
    const presented = params.get("token") || "";
    const record = await validateAccessToken(oauthStore(), presented, publicOrigin(req));
    if (!record) {
      const any = presented ? await oauthStore().getToken(sha256(presented)) : null;
      if (!any || any.revokedAt || any.expiresAt < new Date().toISOString()) return noStoreJson({ active: false });
      return noStoreJson({
        active: true, token_type: any.kind, client_id: any.clientId, sub: any.userId,
        scope: any.scopes.join(" "), exp: Math.floor(Date.parse(any.expiresAt) / 1000), aud: any.resource,
      });
    }
    return noStoreJson({
      active: true, token_type: "Bearer", client_id: record.clientId, sub: record.userId,
      scope: record.scopes.join(" "), exp: Math.floor(Date.parse(record.expiresAt) / 1000), aud: record.resource,
      tenant_id: record.tenantId, local_id: record.localId,
    });
  } catch (e) { return oauthErrorResponse(e); }
}
