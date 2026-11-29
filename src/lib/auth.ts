import "server-only";

// Who is asking. Every page and every action calls this: nothing trusts the proxy alone.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { config } from "./config";
import { type Role, roleOf } from "./rules";
import { fromChunks, SESSION_COOKIE, type Session, unseal } from "./seal";

export type User = { name: string; email: string; role: Role | null; accessToken: string };

/** The raw session. Only the sign-out route needs it. Everything else uses currentUser. */
export const currentSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const sealed = fromChunks(SESSION_COOKIE, (name) => jar.get(name)?.value);
  return unseal<Session>(sealed, config().sessionSecret);
});

export async function currentUser(): Promise<User | null> {
  const session = await currentSession();
  if (!session) return null;
  return { name: session.name, email: session.email, role: roleOf(session.groups), accessToken: session.accessToken };
}

/** For pages: sends anyone who is not signed in to the sign-in page. */
export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/sign-in");
}
