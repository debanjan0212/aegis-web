import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NavLink } from "@/components/nav-link";
import { currentSession, requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { clearSession } from "@/lib/cookies";
import { endSessionUrl } from "@/lib/oidc";

/** Ends the session here, then sends the browser to the sign-in service so it ends its own session too. */
async function signOut() {
  "use server";
  const target = await endSessionUrl(await currentSession());
  clearSession(await cookies());
  redirect(target?.toString() ?? "/sign-in");
}

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <header className="topbar">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
          <p className="brand">
            Aegis <small>console</small>
          </p>
          <nav className="capsule" aria-label="Sections">
            <NavLink href="/overview">Overview</NavLink>
            {config().agentsUrl && user.role && <NavLink href="/ask">Ask</NavLink>}
            {user.role === "admin" && <NavLink href="/people">People</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-4">
            <span className={`mark ${user.role ?? "none"} text-sm`} title={user.email}>
              {user.name}
            </span>
            <form action={signOut}>
              <button className="button quiet" type="submit">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </>
  );
}
