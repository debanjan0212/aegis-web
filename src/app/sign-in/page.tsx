import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Instrument } from "@/components/instrument";
import { currentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { safePath } from "@/lib/rules";

export const metadata: Metadata = { title: "Sign in" };

const PROBLEMS: Record<string, string> = {
  provider: "The sign-in service did not answer. Try again in a minute.",
  callback: "That sign-in did not complete. Start again.",
};

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; problem?: string }>;
}) {
  const { returnTo, problem } = await searchParams;
  if (await currentUser()) redirect(safePath(returnTo));

  const provider = new URL(config().issuer).host;
  const start = `/auth/login?returnTo=${encodeURIComponent(safePath(returnTo))}`;

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <section>
        <p className="brand">Aegis</p>
        <h1 className="mt-10">Sign in to the console</h1>
        <p className="mt-3 max-w-[38ch] text-mute">
          One sign-in for the war room, the agent fleet and the tools around them.
        </p>

        {problem && PROBLEMS[problem] && (
          <p className="notice problem mt-6" role="alert">
            {PROBLEMS[problem]}
          </p>
        )}

        {/* A plain link on purpose: this address answers with a redirect to the sign-in service, not with a page. */}
        <a className="button mt-8" href={start}>
          Sign in
        </a>
        <p className="mt-5 font-mono text-xs text-mute">You will enter your password at {provider}.</p>
      </section>

      <figure>
        <Instrument />
        <figcaption className="mt-2 text-center font-mono text-xs text-mute">
          Lit: built. Hollow: being built.
        </figcaption>
      </figure>
    </main>
  );
}
