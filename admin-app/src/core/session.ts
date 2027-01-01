import "server-only";
import { cookies } from "next/headers";
import { COOKIE_SESSION, COOKIE_TARGET, findTarget, type Target } from "./config";

/** Current backend target (validated against the allow-list, so no open proxy / SSRF). */
export async function currentTarget(): Promise<Target> {
  const jar = await cookies();
  return findTarget(jar.get(COOKIE_TARGET)?.value);
}

export async function currentToken(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(COOKIE_SESSION)?.value;
}

type CookieOpts = { secure: boolean; maxAgeSec?: number };

export async function storeSession(token: string, targetId: string, opts: CookieOpts) {
  const jar = await cookies();
  const base = { httpOnly: true, sameSite: "strict" as const, secure: opts.secure, path: "/" };
  jar.set(COOKIE_SESSION, token, { ...base, maxAge: opts.maxAgeSec });
  jar.set(COOKIE_TARGET, targetId, { ...base, maxAge: opts.maxAgeSec });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE_SESSION);
}
