import { protectedResourceMetadata, publicOrigin } from "@/lib/oauth";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  return Response.json(protectedResourceMetadata(publicOrigin(req)), { headers: { "cache-control": "public, max-age=3600" } });
}
