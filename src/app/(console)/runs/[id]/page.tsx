import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentsProblem, readRun } from "@/lib/agents";
import { askedBy, inProgress, type Recorded, RISK, STATUS, stepName, wantedBy } from "@/lib/ask-rules";
import { requireUser } from "@/lib/auth";
import { decideRun } from "../../ask/actions";
import { Refresher } from "./refresher";

export const metadata: Metadata = { title: "Run" };

const NOTICES: Record<string, { text: string; problem?: boolean }> = {
  approved: { text: "Approved. The change is being made now." },
  refused: { text: "Refused. Nothing was changed." },
  "nothing-waiting": {
    text: "That change was no longer waiting. It was decided already, or it timed out.",
    problem: true,
  },
  problem: { text: "The agents did not take the decision. Nothing was changed. Try again.", problem: true },
};

export default async function RunPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  let recorded: Recorded | null;
  try {
    recorded = await readRun(user.accessToken, id);
  } catch (problem) {
    if (!(problem instanceof AgentsProblem)) throw problem;
    return (
      <div className="panel max-w-xl">
        <h1>Run</h1>
        <p className="notice problem mt-4">{problem.message}</p>
      </div>
    );
  }
  if (!recorded) notFound();

  const { run, events, intact } = recorded;
  const wanted = wantedBy(recorded);
  const notice = NOTICES[(await searchParams).notice ?? ""];

  return (
    <div className="grid gap-6">
      <Refresher active={inProgress(run.status)} />
      <section className="panel">
        <p className="text-sm">
          <Link href="/ask">Ask</Link> <span className="text-mute">/ run {run.id}</span>
        </p>
        <h1 className="mt-3">{run.question}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mute">
          <span className={`state ${run.status}`} data-testid="status">
            {STATUS[run.status]}
          </span>
          <span>Asked by {askedBy(recorded)}</span>
          <span className={intact ? undefined : "text-held"} data-testid="intact">
            {intact ? "Record intact" : "The record of this run was changed after it was written"}
          </span>
        </p>
        {notice && <p className={`notice mt-4 ${notice.problem ? "problem" : ""}`}>{notice.text}</p>}
      </section>

      {wanted && (
        <section className="panel approval" aria-labelledby="approval">
          <h2 className="label" id="approval">
            A change is waiting for an admin
          </h2>
          <p className="mt-4 font-mono text-sm">
            {wanted.tool}{" "}
            {Object.entries(wanted.arguments)
              .map(([name, value]) => `${name}=${String(value)}`)
              .join(" ")}
          </p>
          <p className={`risk ${wanted.risk} mt-4`} data-testid="risk">
            <strong>{RISK[wanted.risk]}</strong>
            {wanted.score !== null && <span>{wanted.score} of 100</span>}
          </p>
          {wanted.reasons.length > 0 && (
            <ul className="reasons mt-2">
              {wanted.reasons.map((reason) => (
                <li key={reason.why}>
                  <span>+{reason.points}</span>
                  {reason.why}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-mute">
            You approve exactly this call. If anything in it changes, the approval no longer fits.
          </p>
          <ul className="checks mt-4">
            {wanted.checks.map((check) => (
              <li key={check.check} className={check.ok ? "ok" : "failed"}>
                {check.check} <small>{check.detail}</small>
              </li>
            ))}
          </ul>
          {user.role === "admin" ? (
            <form action={decideRun} className="mt-5 flex flex-wrap items-center gap-3">
              <input type="hidden" name="runId" value={run.id} />
              <input type="hidden" name="fingerprint" value={wanted.fingerprint} />
              <button className="button" type="submit" name="go" value="yes">
                Approve
              </button>
              <button className="button quiet" type="submit" name="go" value="no">
                Refuse
              </button>
            </form>
          ) : (
            <p className="mt-5 text-sm text-mute">
              Only an admin can approve or refuse it. Nothing happens until one does.
            </p>
          )}
        </section>
      )}

      {run.answer && (
        <section className="panel answer">
          <h2 className="label">Answer</h2>
          <p className="mt-4 whitespace-pre-wrap" data-testid="answer">
            {run.answer}
          </p>
        </section>
      )}

      <section className="panel">
        <h2 className="label">Every step, as recorded</h2>
        <ol className="steps mt-4">
          {events.map((step) => (
            <li key={step.seq} className={step.kind}>
              <span className="what">{stepName(step.kind)}</span>
              <p className="whitespace-pre-wrap">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
