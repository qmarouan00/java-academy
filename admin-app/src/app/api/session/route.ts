import type { NextRequest } from "next/server";
import { findTarget, targets } from "@/core/config";
import { clearSession, currentTarget, currentToken, storeSession } from "@/core/session";

type LoginBody = { username?: string; password?: string; token?: string; target?: string };
type BackendLogin = { ok?: boolean; token?: string; expiresAt?: number | string; user?: unknown; error?: string };

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Same-origin guard for state-changing requests (CSRF). */
function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  return !origin || origin === req.nextUrl.origin;
}

/** GET: list targets and, when logged in, the current user. */
export async function GET() {
  const target = await currentTarget();
  const token = await currentToken();
  const list = targets.map(({ id, label }) => ({ id, label }));
  if (!token) return json({ authenticated: false, targets: list, target: target.id });
  const res = await fetch(`${target.url}/api/admin/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).catch(() => null);
  if (!res || !res.ok) return json({ authenticated: false, targets: list, target: target.id });
  const data = (await res.json()) as { user?: unknown };
  return json({ authenticated: true, user: data.user, targets: list, target: target.id });
}

/** POST: log in against the chosen target; the backend token never reaches the browser. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ error: "Requête cross-origin refusée." }, 403);
  const body = (await req.json().catch(() => ({}))) as LoginBody;
  const target = findTarget(body.target);
  const payload = body.token ? { token: body.token } : { username: body.username, password: body.password };

  const res = await fetch(`${target.url}/api/admin/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return json({ error: `Serveur injoignable (${target.label}).` }, 502);

  const data = (await res.json().catch(() => ({}))) as BackendLogin;
  if (!res.ok || !data.token) return json({ error: data.error ?? "Connexion refusée." }, res.status === 401 ? 401 : 502);

  const expires = typeof data.expiresAt === "number" ? data.expiresAt : Date.parse(String(data.expiresAt ?? ""));
  const maxAgeSec = Number.isFinite(expires) ? Math.max(60, Math.floor((expires - Date.now()) / 1000)) : 8 * 3600;
  await storeSession(data.token, target.id, { secure: req.nextUrl.protocol === "https:", maxAgeSec });
  return json({ ok: true, user: data.user, target: target.id });
}

/** DELETE: log out (best effort on the backend, always clears the cookie). */
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return json({ error: "Requête cross-origin refusée." }, 403);
  const target = await currentTarget();
  const token = await currentToken();
  if (token) {
    await fetch(`${target.url}/api/admin/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }).catch(() => null);
  }
  await clearSession();
  return json({ ok: true });
}
