import { currentUser, hashSecret, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { try { const u = await currentUser(req); return Response.json({ orders: await store().orders(u) }); } catch (e) { return jsonError(e); } }
export async function POST(req: Request) {
  try {
    const u = await currentUser(req); const body = await req.json();
    const input = { ...body, approverPinHash: body.approverPin ? hashSecret(String(body.approverPin)) : undefined };
    delete input.approverPin;
    return Response.json({ order: await store().createOrder(u, input) });
  } catch (e) { return jsonError(e); }
}
