import type { Metadata } from "next";
import Link from "next/link";
import { AgentsProblem, recentRuns } from "@/lib/agents";
import { type Run, STATUS } from "@/lib/ask-rules";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { AskForm } from "./ask-form";

export const metadata: Metadata = { title: "Ask" };

function Closed({ why }: { why: string }) {
  return (
    <div className="panel max-w-xl">
      <h1>Ask</h1>
      <p className="mt-3 text-mute">{why}</p>
    </div>
  );
}

export default async function Ask() {
  const user = await requireUser();
  if (!config().agentsUrl) return <Closed why="The agents are not connected to this console yet." />;
  if (!user.role) return <Closed why="Your account is not in a group yet, so you cannot ask. An admin can add you." />;

  let runs: Run[] = [];
  let problem = "";
  try {
    runs = await recentRuns(user.accessToken);
  } catch (caught) {
    if (!(caught instanceof AgentsProblem)) throw caught;
    problem = caught.message;
  }

  return (
    <div className="grid gap-6">
      <section className="panel">
        <h1>Ask</h1>
        <p className="mt-2 mb-5 max-w-[60ch] text-mute">
          Ask about your systems in plain words. The agents look at the cluster and answer from what they find. Every
          step is recorded.
        </p>
        <AskForm />
      </section>

      <section className="panel">
        <h2 className="label">Recent questions</h2>
        {problem && <p className="notice problem mt-4">{problem}</p>}
        {!problem && runs.length === 0 && <p className="mt-4 text-mute">Nothing has been asked yet.</p>}
        <ul className="runs mt-4">
          {runs.map((run) => (
            <li key={run.id}>
              <Link href={`/runs/${run.id}`}>{run.question}</Link>
              <span className={`state ${run.status}`}>{STATUS[run.status]}</span>
              <time dateTime={run.started}>
                {new Date(run.started).toLocaleString("en-GB", { timeZone: "UTC" })} UTC
              </time>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
