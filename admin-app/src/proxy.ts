import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic auth gate (Next.js 16 "proxy", formerly middleware): a missing session cookie
 * redirects to /login immediately. Real authorization happens on the API, which checks the token.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("admin_session");
  if (!hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api|_next|favicon.ico|icon|.*\\..*).*)"],
};
