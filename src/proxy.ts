// Runs before every page. It does two jobs:
// 1. writes the Content-Security-Policy for this one response, with a fresh nonce
// 2. keeps the session alive, by swapping tokens that are about to expire for new ones
//
// It is a first check only. Every page and action still asks "who is this?" for itself (src/lib/auth.ts).

import { type NextRequest, NextResponse } from "next/server";
import { config as settings } from "@/lib/config";
import { clearSession, sessionCookies, writeCookies } from "@/lib/cookies";
import { refresh } from "@/lib/oidc";
import { type Cookie, fromChunks, SESSION_COOKIE, type Session, unseal } from "@/lib/seal";

const REFRESH_WHEN_SECONDS_LEFT = 60;

function contentSecurityPolicy(nonce: string): string {
  const { issuer, appUrl } = settings();
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // The development tools of Next.js add inline styles, so the strict rule is for the built console only.
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Signing out posts a form here and is then sent on to the sign-in provider.
    `form-action 'self' ${new URL(issuer).origin}`,
    "frame-ancestors 'none'",
    ...(appUrl.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

function toSignIn(request: NextRequest): NextResponse {
  const url = new URL("/sign-in", settings().appUrl);
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/") url.searchParams.set("returnTo", pathname + search);
  const response = NextResponse.redirect(url);
  clearSession(response.cookies);
  return response;
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce);
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);

  const { pathname } = request.nextUrl;
  const open = pathname === "/sign-in" || pathname.startsWith("/auth/");
  let renewed: Cookie[] | null = null;

  if (!open) {
    const sealed = fromChunks(SESSION_COOKIE, (name) => request.cookies.get(name)?.value);
    const session = await unseal<Session>(sealed, settings().sessionSecret);
    if (!session) return toSignIn(request);

    if (session.accessExpiresAt - Date.now() / 1000 < REFRESH_WHEN_SECONDS_LEFT) {
      const fresh = await refresh(session);
      if (!fresh) return toSignIn(request);
      renewed = await sessionCookies(fresh);
      // Put the new session on the incoming request too, so the page that renders now already sees it.
      for (const cookie of renewed) {
        if (cookie.value) request.cookies.set(cookie.name, cookie.value);
        else request.cookies.delete(cookie.name);
      }
      headers.set("cookie", request.cookies.toString());
    }
  }

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  if (renewed) writeCookies(response.cookies, renewed);
  return response;
}

export const config = {
  // Everything except the files Next.js serves as they are.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
