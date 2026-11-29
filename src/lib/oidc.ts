import "server-only";

// Sign-in with any provider that speaks OpenID Connect. Nothing in this file is specific to Keycloak:
// moving to Okta or Microsoft Entra means changing OIDC_ISSUER and OIDC_CLIENT_ID.

import * as oidc from "openid-client";
import { config } from "./config";
import { checkIssuer, safePath } from "./rules";
import type { Session } from "./seal";

export type PendingLogin = { verifier: string; state: string; nonce: string; returnTo: string };

let discovered: Promise<oidc.Configuration> | undefined;

/** Reads the provider's own description of itself once, and again only if that failed. */
function provider(): Promise<oidc.Configuration> {
  discovered ??= discover().catch((problem) => {
    discovered = undefined;
    throw problem;
  });
  return discovered;
}

async function discover(): Promise<oidc.Configuration> {
  const { issuer, clientId } = config();
  const url = checkIssuer(issuer);
  // The console holds no client secret. PKCE protects the sign-in instead.
  const options = url.protocol === "http:" ? { execute: [oidc.allowInsecureRequests] } : undefined;
  return oidc.discovery(url, clientId, undefined, oidc.None(), options);
}

const callbackUrl = () => `${config().appUrl}/auth/callback`;

export async function startLogin(returnTo: string | null): Promise<{ url: URL; pending: PendingLogin }> {
  const pending: PendingLogin = {
    verifier: oidc.randomPKCECodeVerifier(),
    state: oidc.randomState(),
    nonce: oidc.randomNonce(),
    returnTo: safePath(returnTo),
  };
  const url = oidc.buildAuthorizationUrl(await provider(), {
    redirect_uri: callbackUrl(),
    scope: "openid profile email",
    code_challenge: await oidc.calculatePKCECodeChallenge(pending.verifier),
    code_challenge_method: "S256",
    state: pending.state,
    nonce: pending.nonce,
  });
  return { url, pending };
}

/** Exchanges the code the provider sent back for tokens. Throws when anything about the answer does not match. */
export async function finishLogin(query: string, pending: PendingLogin): Promise<Session> {
  // Built from APP_URL, not from the incoming request, so it is right behind a load balancer too.
  const tokens = await oidc.authorizationCodeGrant(await provider(), new URL(callbackUrl() + query), {
    pkceCodeVerifier: pending.verifier,
    expectedState: pending.state,
    expectedNonce: pending.nonce,
  });
  const session = toSession(tokens);
  if (!session) throw new Error("The provider sent no identity token.");
  return session;
}

/** Trades the refresh token for new tokens. Returns null when the provider says the sign-in is over. */
export async function refresh(session: Session): Promise<Session | null> {
  if (!session.refreshToken) return null;
  try {
    const tokens = await oidc.refreshTokenGrant(await provider(), session.refreshToken);
    const fresh = toSession(tokens);
    return {
      ...session,
      ...fresh,
      accessToken: tokens.access_token,
      accessExpiresAt: expiry(tokens),
      refreshToken: tokens.refresh_token ?? session.refreshToken,
      idToken: tokens.id_token ?? session.idToken,
    };
  } catch {
    return null;
  }
}

/** Where to send the browser so the provider ends its own session too. Null when the provider has no such page. */
export async function endSessionUrl(session: Session | null): Promise<URL | null> {
  try {
    return oidc.buildEndSessionUrl(await provider(), {
      post_logout_redirect_uri: `${config().appUrl}/sign-in`,
      ...(session?.idToken ? { id_token_hint: session.idToken } : {}),
    });
  } catch {
    return null;
  }
}

type Tokens = oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers;

const expiry = (tokens: Tokens) => Math.floor(Date.now() / 1000) + (tokens.expiresIn() ?? 60);

function toSession(tokens: Tokens): Session | null {
  const claims = tokens.claims();
  if (!claims) return null;
  return {
    sub: claims.sub,
    name: String(claims.name ?? claims.preferred_username ?? claims.email ?? "Unknown"),
    email: String(claims.email ?? ""),
    groups: Array.isArray(claims.groups) ? claims.groups.map(String) : [],
    accessToken: tokens.access_token,
    accessExpiresAt: expiry(tokens),
    refreshToken: tokens.refresh_token,
    idToken: tokens.id_token,
  };
}
