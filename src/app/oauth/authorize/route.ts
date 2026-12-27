import { cookieFrom, makeSession, readSession, sessionCookie, verifySecret } from "@/lib/auth";
import { requireManager, type User } from "@/lib/domain";
import {
  clientIp, issueCode, oauthStore, publicOrigin, rateLimited, SCOPE_DESCRIPTIONS,
  sha256, safeEqual, validateAuthorize, type AuthorizeParams,
} from "@/lib/oauth";
import { store } from "@/lib/server";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const paramsFrom = (q: URLSearchParams): AuthorizeParams => ({
  clientId: q.get("client_id") || "",
  redirectUri: q.get("redirect_uri") || "",
  responseType: q.get("response_type") || "",
  scope: q.get("scope") || "",
  state: q.get("state") || undefined,
  codeChallenge: q.get("code_challenge") || "",
  codeChallengeMethod: q.get("code_challenge_method") || "",
  resource: q.get("resource") || undefined,
});
const hidden = (p: AuthorizeParams) => [
  ["client_id", p.clientId], ["redirect_uri", p.redirectUri], ["response_type", p.responseType],
  ["scope", p.scope], ["state", p.state || ""], ["code_challenge", p.codeChallenge],
  ["code_challenge_method", p.codeChallengeMethod], ["resource", p.resource || ""],
].map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("");
const csrfFor = (session: string, p: AuthorizeParams) =>
  sha256(`csrf:${session}:${p.clientId}:${p.redirectUri}:${p.codeChallenge}`);

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · KANTADO</title><style>
body{font-family:system-ui,sans-serif;max-width:480px;margin:40px auto;padding:0 16px;color:#1c1917}
.card{border:1px solid #e7e5e4;border-radius:16px;padding:24px}label{display:block;margin:12px 0}
input{width:100%;padding:10px;border:1px solid #d6d3d1;border-radius:8px;box-sizing:border-box}
button{padding:12px 20px;border:0;border-radius:10px;background:#b91c1c;color:#fff;font-weight:600;cursor:pointer}
button.secundario{background:#e7e5e4;color:#1c1917}.error{color:#b91c1c}.muted{color:#78716c;font-size:14px}
ul{padding-left:20px}.fila{display:flex;gap:12px;margin-top:20px}</style></head>
<body><div class="card"><h1>${esc(title)}</h1>${body}</div></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" } },
  );
}
const errorPage = (message: string) =>
  page("No se puede autorizar", `<p class="error">${esc(message)}</p><p class="muted">Cierra esta ventana y vuelve a intentarlo desde tu Muse.</p>`, 400);

async function sessionUser(req: Request): Promise<{ user: User; session: string } | null> {
  const session = cookieFrom(req);
  const userId = readSession(session);
  if (!session || !userId) return null;
  const user = await store().userById(userId);
  return user ? { user, session } : null;
}

export async function GET(req: Request) {
  const origin = publicOrigin(req);
  const p = paramsFrom(new URL(req.url).searchParams);
  let validated;
  try { validated = await validateAuthorize(oauthStore(), p, origin); }
  catch (e) { return errorPage(e instanceof Error ? e.message : "Petición no válida"); }
  const { client, scopes } = validated;
  const auth = await sessionUser(req);
  if (!auth) {
    return page("Entrar en KANTADO", `
      <p><strong>${esc(client.clientName)}</strong> quiere conectarse a tu restaurante.</p>
      <p class="muted">Entra con tu cuenta de dueño o gerente. Tu contraseña no sale de KANTADO.</p>
      <form method="post" action="/oauth/authorize">${hidden(p)}
        <input type="hidden" name="accion" value="entrar">
        <label>Correo<input name="email" type="email" autocomplete="username" required></label>
        <label>Contraseña<input name="password" type="password" autocomplete="current-password" required></label>
        <div class="fila"><button type="submit">Entrar</button></div>
      </form>`);
  }
  try { requireManager(auth.user); }
  catch { return errorPage("Esta conexión es solo para dueño o gerente."); }
  const scopeList = scopes.map((s) => `<li>${esc(SCOPE_DESCRIPTIONS[s] || s)}</li>`).join("");
  return page("Autorizar conexión", `
    <p><strong>${esc(client.clientName)}</strong> quiere actuar como <strong>${esc(auth.user.name)}</strong>
    (${esc(auth.user.role)}) en tu local <strong>${esc(auth.user.localId)}</strong>.</p>
    <p>Podrá:</p><ul>${scopeList}</ul>
    <p class="muted">Cambiar precios o carta seguirá necesitando tu confirmación explícita.
    Puedes revocar esta conexión cuando quieras; el acceso caduca en 15 minutos y se renueva solo si autorizas mantenerla.</p>
    <form method="post" action="/oauth/authorize">${hidden(p)}
      <input type="hidden" name="accion" value="decidir">
      <input type="hidden" name="csrf" value="${csrfFor(auth.session, p)}">
      <div class="fila">
        <button type="submit" name="decision" value="autorizar">Autorizar</button>
        <button type="submit" name="decision" value="denegar" class="secundario">No autorizar</button>
      </div>
    </form>`);
}

export async function POST(req: Request) {
  const origin = publicOrigin(req);
  const form = new URLSearchParams(await req.text());
  const p = paramsFrom(form);
  let validated;
  try { validated = await validateAuthorize(oauthStore(), p, origin); }
  catch (e) { return errorPage(e instanceof Error ? e.message : "Petición no válida"); }
  const { client, scopes, resource } = validated;

  if (form.get("accion") === "entrar") {
    if (rateLimited(`oauth-login:${clientIp(req)}`, 10))
      return errorPage("Demasiados intentos. Espera un minuto y vuelve a intentarlo.");
    const user = await store().userByEmail(form.get("email") || "");
    if (!user || !["dueno", "gerente"].includes(user.role) || !verifySecret(form.get("password") || "", user.passwordHash))
      return errorPage("Correo o contraseña no válidos.");
    const back = new URLSearchParams();
    for (const [k, v] of Object.entries({
      client_id: p.clientId, redirect_uri: p.redirectUri, response_type: p.responseType, scope: p.scope,
      state: p.state || "", code_challenge: p.codeChallenge, code_challenge_method: p.codeChallengeMethod, resource: p.resource || "",
    })) if (v) back.set(k, v);
    return new Response(null, {
      status: 303,
      headers: { location: `/oauth/authorize?${back}`, "set-cookie": sessionCookie(makeSession(user.id)), "cache-control": "no-store" },
    });
  }

  const auth = await sessionUser(req);
  if (!auth) return errorPage("Tu sesión caducó. Vuelve a intentarlo desde tu Muse.");
  try { requireManager(auth.user); } catch { return errorPage("Esta conexión es solo para dueño o gerente."); }
  if (!safeEqual(form.get("csrf") || "", csrfFor(auth.session, p))) return errorPage("Formulario caducado. Vuelve a intentarlo.");

  const redirect = new URL(p.redirectUri);
  if (p.state) redirect.searchParams.set("state", p.state);
  redirect.searchParams.set("iss", origin);
  if (form.get("decision") !== "autorizar") {
    redirect.searchParams.set("error", "access_denied");
    redirect.searchParams.set("error_description", "El gerente no autorizó la conexión");
    return new Response(null, { status: 303, headers: { location: redirect.toString(), "cache-control": "no-store" } });
  }
  const code = await issueCode(oauthStore(), {
    client, user: auth.user, scopes, redirectUri: p.redirectUri, codeChallenge: p.codeChallenge, resource,
  });
  await store().recordAudit(auth.user, "oauth_autorizado",
    `${client.clientName} autorizado por MCP gerente · scopes ${scopes.join(" ")} · local ${auth.user.localId}`);
  redirect.searchParams.set("code", code);
  return new Response(null, { status: 303, headers: { location: redirect.toString(), "cache-control": "no-store" } });
}
