// Turns a session into encrypted cookie values and back. Nothing here knows about Next.js, so it is easy to test.

import { createHash } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";

export const SESSION_COOKIE = "aegis_session";
export const LOGIN_COOKIE = "aegis_login";
export const SESSION_SECONDS = 12 * 60 * 60;
export const LOGIN_SECONDS = 10 * 60;

// A browser drops a cookie larger than about 4096 bytes, and three tokens do not fit in one.
const CHUNK_SIZE = 3800;
export const MAX_CHUNKS = 5;

export type Session = {
  sub: string;
  name: string;
  email: string;
  groups: string[];
  accessToken: string;
  accessExpiresAt: number; // seconds since 1970
  refreshToken?: string;
  idToken?: string;
};

export type Cookie = { name: string; value: string };

function keyFrom(secret: string): Uint8Array {
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET is missing or shorter than 32 characters. Make one with: openssl rand -hex 32");
  }
  return createHash("sha256").update(secret).digest();
}

export async function seal(value: object, secret: string, lifetimeSeconds: number): Promise<string> {
  return new EncryptJWT({ ...value })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setExpirationTime(Math.floor(Date.now() / 1000) + lifetimeSeconds)
    .encrypt(keyFrom(secret));
}

/** Returns null for anything that is not a value we sealed and that has not expired. */
export async function unseal<T>(sealed: string | undefined, secret: string): Promise<T | null> {
  if (!sealed) return null;
  try {
    const { payload } = await jwtDecrypt(sealed, keyFrom(secret));
    return payload as T;
  } catch {
    return null;
  }
}

/** Splits a value over numbered cookies. Chunks that are no longer needed come back empty, so the caller deletes them. */
export function toChunks(name: string, value: string): Cookie[] {
  const count = Math.ceil(value.length / CHUNK_SIZE);
  if (count > MAX_CHUNKS) throw new Error("The session is too large to store in cookies.");
  return Array.from({ length: MAX_CHUNKS }, (_, index) => ({
    name: `${name}.${index}`,
    value: value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
  }));
}

export function fromChunks(name: string, read: (name: string) => string | undefined): string | undefined {
  let value = "";
  for (let index = 0; index < MAX_CHUNKS; index++) {
    const chunk = read(`${name}.${index}`);
    if (!chunk) break;
    value += chunk;
  }
  return value || undefined;
}
