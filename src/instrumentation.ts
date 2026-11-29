// Runs once when the server starts. A console with no session key, or with a sign-in address that would send
// tokens unprotected, refuses to start. That is easier to notice than a sign-in button that fails later.

import { config } from "@/lib/config";
import { checkIssuer } from "@/lib/rules";

export function register() {
  const { sessionSecret, issuer } = config();
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET is missing or shorter than 32 characters. Make one with: openssl rand -hex 32");
  }
  checkIssuer(issuer);
}
