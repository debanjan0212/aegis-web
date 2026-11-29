import "server-only";

// The one place that knows how the session is kept in cookies.

import { config } from "./config";
import { type Cookie, SESSION_COOKIE, SESSION_SECONDS, type Session, seal, toChunks } from "./seal";

/** How every cookie of ours is set: unreadable by scripts, sent only to this site, and only over https when the site has it. */
export function cookieOptions(maxAge: number) {
  return { httpOnly: true, sameSite: "lax" as const, secure: config().secureCookies, path: "/", maxAge };
}

type Jar = {
  set(name: string, value: string, options: ReturnType<typeof cookieOptions>): unknown;
  delete(name: string): unknown;
};

/** The session as encrypted cookie values. Pieces an earlier, longer session may have left behind come back empty. */
export async function sessionCookies(session: Session): Promise<Cookie[]> {
  return toChunks(SESSION_COOKIE, await seal(session, config().sessionSecret, SESSION_SECONDS));
}

export function writeCookies(jar: Jar, cookies: Cookie[]): void {
  for (const cookie of cookies) {
    if (cookie.value) jar.set(cookie.name, cookie.value, cookieOptions(SESSION_SECONDS));
    else jar.delete(cookie.name);
  }
}

export async function writeSession(jar: Jar, session: Session): Promise<void> {
  writeCookies(jar, await sessionCookies(session));
}

export function clearSession(jar: Jar): void {
  for (const chunk of toChunks(SESSION_COOKIE, "")) jar.delete(chunk.name);
}
