export const dynamic = "force-dynamic";
export async function POST() { return Response.json({ ok: true }, { headers: { "set-cookie": "kantado_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" } }); }
