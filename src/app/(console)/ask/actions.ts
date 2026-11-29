"use server";

import { redirect } from "next/navigation";
import { AgentsProblem, ask, decide } from "@/lib/agents";
import { FINGERPRINT, parseQuestion, RUN_ID } from "@/lib/ask-rules";
import { currentUser } from "@/lib/auth";

export type AskResult = { message: string } | null;

/** Starts a run and goes to its page. Anyone in a group may ask. The agents decide what the answer may involve. */
export async function askQuestion(_previous: AskResult, form: FormData): Promise<AskResult> {
  const user = await currentUser();
  if (!user?.role) return { message: "Your account is not in a group yet, so you cannot ask." };
  const parsed = parseQuestion(form.get("question"));
  if (typeof parsed === "string") return { message: parsed };

  let id: string;
  try {
    id = await ask(user.accessToken, parsed.question);
  } catch (problem) {
    if (problem instanceof AgentsProblem) return { message: problem.message };
    throw problem;
  }
  redirect(`/runs/${id}`);
}

/** An admin's go or no-go on the change a run is waiting for. Checked here, and again by the agent service. */
export async function decideRun(form: FormData): Promise<void> {
  const user = await currentUser();
  if (user?.role !== "admin") throw new Error("Only an admin can approve or refuse a change.");
  const id = String(form.get("runId"));
  const fingerprint = String(form.get("fingerprint"));
  const go = form.get("go") === "yes";
  if (!RUN_ID.test(id) || !FINGERPRINT.test(fingerprint)) throw new Error("That is not a decision this page sent.");

  let recorded: boolean;
  try {
    recorded = await decide(user.accessToken, id, fingerprint, go, String(form.get("reason") ?? "").slice(0, 500));
  } catch (problem) {
    if (problem instanceof AgentsProblem) redirect(`/runs/${id}?notice=problem`);
    throw problem;
  }
  redirect(`/runs/${id}?notice=${recorded ? (go ? "approved" : "refused") : "nothing-waiting"}`);
}
