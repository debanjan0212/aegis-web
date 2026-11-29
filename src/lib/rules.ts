// Small decisions that several places share. Pure functions, so they are easy to test.

export type Role = "admin" | "read";
export const ROLES: Role[] = ["admin", "read"];

/** admin wins when someone is in both groups. Someone in neither has no access. */
export function roleOf(groups: string[]): Role | null {
  if (groups.includes("admin")) return "admin";
  if (groups.includes("read")) return "read";
  return null;
}

const THIS_SITE = "http://console.invalid";

/** Only a path inside this site may be used as a place to return to after sign-in. */
export function safePath(value: string | null | undefined): string {
  if (!value?.startsWith("/")) return "/overview";
  // Read it the way a browser will. "//host", "/\host" and a tab or line break after the first slash
  // all look like a path and still lead to another site.
  const url = URL.parse(value, THIS_SITE);
  return url?.origin === THIS_SITE ? url.pathname + url.search : "/overview";
}

/** Sign-in may use plain http only on this machine. Anywhere else the tokens would travel unprotected. */
export function checkIssuer(issuer: string): URL {
  const url = new URL(issuer);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol === "https:" || (url.protocol === "http:" && local)) return url;
  throw new Error(`OIDC_ISSUER is ${issuer}. It must use https, unless it is on localhost.`);
}

/** Keycloak's admin address for the realm an issuer belongs to: .../realms/aegis becomes .../admin/realms/aegis. */
export function adminUrl(issuer: string): string {
  const url = new URL(issuer);
  if (!url.pathname.includes("/realms/"))
    throw new Error(`OIDC_ISSUER is ${issuer}, which is not a Keycloak realm address.`);
  url.pathname = url.pathname.replace("/realms/", "/admin/realms/").replace(/\/$/, "");
  return url.toString();
}

export type Invite = { email: string; firstName: string; lastName: string; role: Role };

/** Checks an invite form. Returns the cleaned values, or a sentence that says what to fix. */
export function parseInvite(form: FormData): Invite | string {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const email = text("email").toLowerCase();
  const role = text("role");

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Enter a full email address.";
  if (!text("firstName") || !text("lastName")) return "Enter a first name and a last name.";
  if (role !== "admin" && role !== "read") return "Choose admin or read.";
  return { email, firstName: text("firstName"), lastName: text("lastName"), role };
}
