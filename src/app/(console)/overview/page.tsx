import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCTS } from "@/components/instrument";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "Overview" };

const FAMILY = [{ name: "Aegis", what: "war room", built: true }, ...PRODUCTS];

const ACCESS = {
  admin: "You can change things. Today that means inviting people and moving them between admin and read.",
  read: "You can look at everything and change nothing.",
  none: "Your account is not in a group yet, so there is nothing for you to see. Ask an admin to add you to admin or read.",
};

export default async function Overview() {
  const user = await requireUser();
  const provider = new URL(config().issuer).host;

  return (
    <>
      <h1>{user.name}</h1>
      <p className="mt-1 text-mute">{user.email}</p>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="panel">
          <h2 className="label">Your access</h2>
          <p className={`mark ${user.role ?? "none"} mt-4 text-xl`}>{user.role ?? "no group"}</p>
          <p className="mt-3 max-w-[48ch]">{ACCESS[user.role ?? "none"]}</p>
          {user.role === "admin" && (
            <Link className="button quiet mt-5" href="/people">
              Manage people
            </Link>
          )}
        </section>

        <section className="panel">
          <h2 className="label">Sign-in</h2>
          <p className="mt-4 font-mono text-sm">{provider}</p>
          <p className="mt-3 max-w-[48ch] text-mute">
            Your password lives there, not in this console. If an admin changes your group, the console picks it up
            within five minutes.
          </p>
        </section>

        <section className="panel md:col-span-2">
          <h2 className="label">The Aegis family</h2>
          <ul className="family mt-4">
            {FAMILY.map((product) => (
              <li key={product.name} className={product.built ? undefined : "planned"}>
                {product.name}
                <small>
                  {product.what}
                  {!product.built && <span className="sr-only">, being built</span>}
                </small>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-mute">
            Lit: built. Hollow: being built. Each one gets its own page here as it is wired in.
          </p>
        </section>
      </div>
    </>
  );
}
