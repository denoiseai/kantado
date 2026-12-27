import { ticketText } from "@/lib/domain";
import { currentUser, jsonError, store } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const u = await currentUser(req); const id = new URL(req.url).searchParams.get("id");
    const order = (await store().orders(u)).find((o) => o.id === id);
    if (!order) throw new Error("Ticket no encontrado en este local");
    return new Response(ticketText(order), { headers: { "content-type": "text/plain; charset=utf-8" } });
  } catch (e) { return jsonError(e); }
}
