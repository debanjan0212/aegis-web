"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { invitePerson, sendInvite, setRole } from "@/lib/keycloak-admin";
import { parseInvite } from "@/lib/rules";

export type InviteResult = { ok: boolean; message: string } | null;

/** Every action checks for itself. A hidden button is not a rule: anyone can post a form by hand. */
async function adminToken(): Promise<string> {
  const user = await currentUser();
  if (user?.role !== "admin") throw new Error("Only an admin can manage people.");
  return user.accessToken;
}

export async function invite(_previous: InviteResult, form: FormData): Promise<InviteResult> {
  const token = await adminToken();
  const parsed = parseInvite(form);
  if (typeof parsed === "string") return { ok: false, message: parsed };

  const outcome = await invitePerson(token, parsed);
  revalidatePath("/people");

  if (outcome === "exists") return { ok: false, message: `${parsed.email} already has an account.` };
  if (outcome === "no-email") {
    return {
      ok: false,
      message: `${parsed.email} was added, but the invite email could not be sent. Check the mail settings in Keycloak, then use "Resend invite".`,
    };
  }
  return { ok: true, message: `Invite sent to ${parsed.email}. The link works for three days.` };
}

export async function changeRole(form: FormData): Promise<void> {
  const role = form.get("role");
  if (role !== "admin" && role !== "read") throw new Error("Choose admin or read.");
  await setRole(await adminToken(), String(form.get("userId")), role);
  redirect("/people?notice=moved");
}

export async function resendInvite(form: FormData): Promise<void> {
  const sent = await sendInvite(await adminToken(), String(form.get("userId")));
  redirect(`/people?notice=${sent ? "resent" : "no-email"}`);
}
