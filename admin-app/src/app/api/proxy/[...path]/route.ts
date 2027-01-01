import type { NextRequest } from "next/server";
import { currentTarget, currentToken } from "@/core/session";

/**
 * Server-side proxy to the Academy admin API.
 * - Adds the Bearer token from the httpOnly cookie (the browser never sees it).
 * - Only forwards /api/admin/* paths; the target comes from a validated allow-list.
 * - Streams the response body, so the AI assistant (SSE) works unchanged.
 */
const ALLOWED = /^admin\/[a-z0-9][a-z0-9/_-]*$/i;
const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH", "DELETE"]);

async function forward(req: NextRequest, ctx: RouteContext<"/api/proxy/[...path]">) {
  const { path } = await ctx.params;
  const rel = path.join("/");
  if (!ALLOWED.test(rel)) return Response.json({ error: "Chemin non autorisé." }, { status: 403 });

  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if (origin && origin !== req.nextUrl.origin) {
      return Response.json({ error: "Requête cross-origin refusée." }, { status: 403 });
    }
  }

  const token = await currentToken();
  if (!token) return Response.json({ error: "Non connecté." }, { status: 401 });
  const target = await currentTarget();

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  const contentType = req.headers.get("content-type");
  if (contentType) headers["content-type"] = contentType;
  const source = req.headers.get("x-admin-source");
  if (source === "ai" || source === "ui") headers["X-Admin-Source"] = source;
  const accept = req.headers.get("accept");
  if (accept) headers.accept = accept;

  const upstream = await fetch(`${target.url}/api/${rel}${req.nextUrl.search}`, {
    method: req.method,
    headers,
    body: METHODS_WITH_BODY.has(req.method) ? await req.text() : undefined,
    cache: "no-store",
    signal: req.signal,
  }).catch(() => null);

  if (!upstream) return Response.json({ error: `Serveur injoignable (${target.label}).` }, { status: 502 });

  const out = new Headers();
  for (const name of ["content-type", "cache-control"]) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  out.set("Cache-Control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
