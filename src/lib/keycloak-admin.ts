import "server-only";

// Managing people. This is the one file that talks to Keycloak's own admin API, so it is the one file
// to replace for another provider. Every call is made with the signed-in admin's own token:
// the console holds no admin password, and Keycloak records who did what.

import { config } from "./config";
import { adminUrl, type Invite, ROLES, type Role, roleOf } from "./rules";

export type Person = {
  id: string;
  name: string;
  email: string;
  role: Role | null;
  status: "invited" | "active" | "disabled";
};

type KeycloakUser = {
  id: string;
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  enabled?: boolean;
  requiredActions?: string[];
};

const INVITE_VALID_SECONDS = 3 * 24 * 60 * 60;
const USER_ID = /^[0-9a-f-]{36}$/;

export class KeycloakRefused extends Error {}

async function call(
  token: string,
  method: string,
  path: string,
  body?: unknown,
  allow: number[] = [],
): Promise<Response> {
  const response = await fetch(adminUrl(config().issuer) + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok || allow.includes(response.status)) return response;
  if (response.status === 401 || response.status === 403) {
    throw new KeycloakRefused("Keycloak refused. Your account may no longer be in the admin group.");
  }
  throw new Error(`Keycloak answered ${response.status} to ${method} ${path}`);
}

async function groupIds(token: string): Promise<Record<Role, string>> {
  const groups: { id: string; name: string }[] = await (await call(token, "GET", "/groups")).json();
  const ids = Object.fromEntries(groups.map((group) => [group.name, group.id]));
  for (const role of ROLES) {
    if (!ids[role]) throw new Error(`Keycloak has no group named ${role}. Was the realm set up from aegis-deploy?`);
  }
  return ids as Record<Role, string>;
}

function userPath(userId: string): string {
  if (!USER_ID.test(userId)) throw new Error("That is not a user id.");
  return `/users/${userId}`;
}

export async function listPeople(token: string): Promise<Person[]> {
  const ids = await groupIds(token);
  // shortcut: the first 500 people. Add paging when a tenant gets near that.
  const [users, admins, readers]: KeycloakUser[][] = await Promise.all(
    [
      "/users?max=500&briefRepresentation=false",
      `/groups/${ids.admin}/members?max=500`,
      `/groups/${ids.read}/members?max=500`,
    ].map(async (path) => (await call(token, "GET", path)).json()),
  );
  const groupsOf = (id: string) => [
    ...(admins.some((user) => user.id === id) ? ["admin"] : []),
    ...(readers.some((user) => user.id === id) ? ["read"] : []),
  ];

  return users
    .map(
      (user): Person => ({
        id: user.id,
        name: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username || "No name",
        email: user.email ?? "",
        role: roleOf(groupsOf(user.id)),
        status: !user.enabled ? "disabled" : user.requiredActions?.includes("UPDATE_PASSWORD") ? "invited" : "active",
      }),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Puts someone in one group and takes them out of the other. */
export async function setRole(token: string, userId: string, role: Role): Promise<void> {
  const ids = await groupIds(token);
  const other = role === "admin" ? "read" : "admin";
  await call(token, "PUT", `${userPath(userId)}/groups/${ids[role]}`);
  await call(token, "DELETE", `${userPath(userId)}/groups/${ids[other]}`, undefined, [404]);
}

/** Emails a link where the person sets their own password. Returns false when Keycloak could not send it. */
export async function sendInvite(token: string, userId: string): Promise<boolean> {
  const path = `${userPath(userId)}/execute-actions-email?lifespan=${INVITE_VALID_SECONDS}`;
  // VERIFY_EMAIL is in the list so that opening the link counts as proof that the mailbox is theirs.
  // Without it Keycloak stops the person after the click and sends a second email asking them to verify.
  const response = await call(token, "PUT", path, ["UPDATE_PASSWORD", "VERIFY_EMAIL"], [400, 500]);
  return response.ok;
}

export async function invitePerson(token: string, invite: Invite): Promise<"invited" | "exists" | "no-email"> {
  const body = {
    username: invite.email,
    email: invite.email,
    firstName: invite.firstName,
    lastName: invite.lastName,
    enabled: true,
    requiredActions: ["UPDATE_PASSWORD"],
  };
  const created = await call(token, "POST", "/users", body, [409]);
  if (created.status === 409) return "exists";

  const userId = created.headers.get("Location")?.split("/").pop() ?? "";
  await setRole(token, userId, invite.role);
  return (await sendInvite(token, userId)) ? "invited" : "no-email";
}
