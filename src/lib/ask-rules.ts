// What a question, a run and a decision look like, and the words the console uses for them.
// No imports from the server here, so the browser tests and the unit tests can use it too.
// The shapes are the ones in aegis-contracts (messages.py): Run, Event, and the data of an approval_wanted step.

export type RunStatus = "running" | "waiting_for_a_person" | "done" | "refused" | "failed";

export type Run = {
  id: string;
  asked_by: string;
  question: string;
  status: RunStatus;
  started: string;
  finished: string | null;
  answer: string;
};

export type Step = {
  seq: number;
  time: string;
  actor: string;
  kind: string;
  text: string;
  data: Record<string, unknown>;
};

export type Recorded = { run: Run; events: Step[]; intact: boolean };

export type Check = { check: string; ok: boolean; detail: string };

export type Risk = "low" | "medium" | "high";

/** One thing that makes the change riskier, and the points it adds. Worked out by janus-change-risk in the agent service. */
export type Reason = { points: number; why: string };

/** What an admin is asked to approve: exactly this tool with exactly these arguments. */
export type Wanted = {
  fingerprint: string;
  tool: string;
  arguments: Record<string, unknown>;
  risk: Risk;
  /** 0 to 100. Null when the agent service is an older one that sends only the word. */
  score: number | null;
  reasons: Reason[];
  checks: Check[];
};

export const RISK: Record<Risk, string> = { low: "Low risk", medium: "Medium risk", high: "High risk" };
const MAX_REASONS = 12;

export const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/;
export const FINGERPRINT = /^[0-9a-f]{64}$/;
export const MAX_QUESTION = 4000;

export const STATUS: Record<RunStatus, string> = {
  running: "Working",
  waiting_for_a_person: "Waiting for an admin",
  done: "Answered",
  refused: "Refused by an admin",
  failed: "Stopped",
};

/** A run that can still change, so the page keeps looking. */
export function inProgress(status: RunStatus): boolean {
  return status === "running" || status === "waiting_for_a_person";
}

/** The question from the form, or a sentence saying what is wrong with it. */
export function parseQuestion(value: unknown): { question: string } | string {
  const question = typeof value === "string" ? value.trim() : "";
  if (!question) return "Type a question first.";
  if (question.length > MAX_QUESTION) return `A question can be at most ${MAX_QUESTION} characters.`;
  return { question };
}

const STEP_NAMES: Record<string, string> = {
  asked: "Asked",
  model: "Model",
  tool_call: "Wants a tool",
  verdict: "Policy",
  approval_wanted: "Needs approval",
  decision: "Decision",
  tool_result: "Tool answered",
  answer: "Answer",
  error: "Stopped",
  say: "Note",
};

export function stepName(kind: string): string {
  return STEP_NAMES[kind] ?? kind;
}

/** The change a run is waiting on, read from its last approval_wanted step. Null when it is not waiting. */
export function wantedBy(recorded: Recorded): Wanted | null {
  if (recorded.run.status !== "waiting_for_a_person") return null;
  const step = recorded.events.findLast((event) => event.kind === "approval_wanted");
  const data = step?.data;
  if (!data || typeof data.fingerprint !== "string" || !FINGERPRINT.test(data.fingerprint)) return null;
  return {
    fingerprint: data.fingerprint,
    tool: String(data.tool ?? ""),
    arguments: (data.arguments as Record<string, unknown>) ?? {},
    // A word this page does not know is shown as high: better to make a person look twice than to wave a change through.
    risk: data.risk === "low" || data.risk === "medium" ? data.risk : "high",
    score: typeof data.score === "number" && data.score >= 0 && data.score <= 100 ? Math.round(data.score) : null,
    reasons: reasonsIn(data.reasons),
    checks: Array.isArray(data.checks) ? (data.checks as Check[]) : [],
  };
}

function reasonsIn(value: unknown): Reason[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (one): one is Reason =>
        typeof one === "object" && one !== null && typeof one.points === "number" && typeof one.why === "string",
    )
    .slice(0, MAX_REASONS)
    .map((one) => ({ points: Math.round(one.points), why: one.why.slice(0, 200) }));
}

/** Who asked, by name when the record has one. */
export function askedBy(recorded: Recorded): string {
  const name = recorded.events[0]?.data?.name;
  return typeof name === "string" && name ? name : recorded.run.asked_by;
}
