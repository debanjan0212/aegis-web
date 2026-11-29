import "server-only";

/** Every setting the console reads, with the values that work on a laptop next to `make up` in aegis-deploy. */
export function config() {
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return {
    issuer: process.env.OIDC_ISSUER ?? "http://localhost:8080/realms/aegis",
    clientId: process.env.OIDC_CLIENT_ID ?? "aegis-web",
    appUrl,
    sessionSecret: process.env.SESSION_SECRET ?? "",
    secureCookies: appUrl.startsWith("https://"),
    // Where the agent service and the flight recorder are. Empty means this console runs without the agents.
    agentsUrl: (process.env.AGENTS_URL ?? "").replace(/\/$/, ""),
    clioUrl: (process.env.CLIO_URL ?? "").replace(/\/$/, ""),
  };
}
