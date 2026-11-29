import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { KeycloakRefused, listPeople, type Person } from "@/lib/keycloak-admin";
import { ROLES } from "@/lib/rules";
import { changeRole, resendInvite } from "./actions";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "People" };

const NOTICES: Record<string, { text: string; problem?: boolean }> = {
  moved: { text: "Access changed. It reaches that person's console within five minutes." },
  resent: { text: "Invite sent again. The link works for three days." },
  "no-email": { text: "The invite email could not be sent. Check the mail settings in Keycloak.", problem: true },
};

const STATUS = {
  invited: { text: "Invited", hint: "Has not set a password yet" },
  active: { text: "Active", hint: undefined },
  disabled: { text: "Switched off", hint: "Cannot sign in" },
};

const REFUSED = {
  read: "Only an admin can manage people. You are signed in with read access.",
  none: "Only an admin can manage people. Your account is not in a group yet.",
  // The console says admin and Keycloak says no. Either the group changed a moment ago, or the realm is an old one.
  keycloak:
    'Keycloak refused to list people. If your access changed in the last few minutes, sign out and sign in again. If not, see "If something goes wrong" in the README.',
};

function Refused({ why }: { why: keyof typeof REFUSED }) {
  return (
    <div className="panel max-w-xl">
      <h1>People</h1>
      <p className="mt-3 text-mute">{REFUSED[why]}</p>
    </div>
  );
}

export default async function People({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const user = await requireUser();
  if (user.role !== "admin") return <Refused why={user.role ?? "none"} />;

  let people: Person[];
  try {
    people = await listPeople(user.accessToken);
  } catch (problem) {
    if (problem instanceof KeycloakRefused) return <Refused why="keycloak" />;
    throw problem;
  }

  const notice = NOTICES[(await searchParams).notice ?? ""];
  const admins = people.filter((person) => person.role === "admin").length;

  return (
    <>
      <h1>People</h1>
      <p className="mt-1 text-mute">
        {people.length} {people.length === 1 ? "person" : "people"}, {admins} with admin access.
      </p>

      {notice && (
        <p className={`notice mt-6 ${notice.problem ? "problem" : ""}`} role="status">
          {notice.text}
        </p>
      )}

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        <section className="panel">
          <table className="people">
            <thead className="max-sm:sr-only">
              <tr>
                <th className="label">Person</th>
                <th className="label">Access</th>
                <th className="label">Status</th>
                <th className="label">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <tr key={person.id}>
                  <td>
                    <p>
                      {person.name}
                      {person.email === user.email && <span className="text-mute"> (you)</span>}
                    </p>
                    <p className="text-sm text-mute [overflow-wrap:anywhere]">{person.email}</p>
                  </td>
                  <td>
                    <span className={`mark ${person.role ?? "none"}`}>{person.role ?? "no group"}</span>
                  </td>
                  <td className="whitespace-nowrap text-sm text-mute" title={STATUS[person.status].hint}>
                    {STATUS[person.status].text}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      {person.status === "invited" && (
                        <form action={resendInvite}>
                          <input type="hidden" name="userId" value={person.id} />
                          <button className="button quiet" type="submit">
                            Resend invite
                          </button>
                        </form>
                      )}
                      {/* Someone in neither group gets both buttons. */}
                      {person.email !== user.email &&
                        ROLES.filter((role) => role !== person.role).map((role) => (
                          <form action={changeRole} key={role}>
                            <input type="hidden" name="userId" value={person.id} />
                            <input type="hidden" name="role" value={role} />
                            <button className="button quiet" type="submit">
                              Make {role}
                            </button>
                          </form>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <h2 className="label mb-4">Invite someone</h2>
          <InviteForm />
        </section>
      </div>
    </>
  );
}
