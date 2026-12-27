import { noStoreJson, oauthErrorResponse, oauthStore, revoke } from "@/lib/oauth";
import { store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const params = new URLSearchParams(await req.text());
    const record = await revoke(oauthStore(), params, req.headers.get("authorization"));
    if (record) {
      const user = await store().userById(record.userId);
      if (user) await store().recordAudit(user, "oauth_revocado", `Conexión MCP gerente revocada (${record.kind})`);
    }
    return noStoreJson({});
  } catch (e) { return oauthErrorResponse(e); }
}
