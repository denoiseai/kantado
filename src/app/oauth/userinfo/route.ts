import { noStoreJson, oauthStore, publicOrigin, validateAccessToken } from "@/lib/oauth";
import { store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const record = auth.startsWith("Bearer ")
    ? await validateAccessToken(oauthStore(), auth.slice(7), publicOrigin(req)) : null;
  if (!record) return noStoreJson({ error: "invalid_token" }, 401);
  const user = await store().userById(record.userId);
  if (!user || user.tenantId !== record.tenantId || user.localId !== record.localId)
    return noStoreJson({ error: "invalid_token" }, 401);
  return noStoreJson({
    sub: user.id, name: user.name, email: user.email, role: user.role,
    tenant_id: user.tenantId, local_id: user.localId, scope: record.scopes.join(" "),
  });
}
