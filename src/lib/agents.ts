import "server-only";

// Asking the agents. Two services stand behind this file: the agent service takes questions and decisions,
// and the flight recorder (clio) holds every step of every run. Each call carries the signed-in person's own
// token, so those services decide what this person may do. The console adds no rights of its own.

import { type Recorded, RUN_ID, type Run } from "./ask-rules";
import { config } from "./config";

/** The agents could not be asked. The message is written for the person looking at the page. */
export class AgentsProblem extends Error {}

const WORDS: Record<number, string> = {
  401: "The agents did not accept your sign-in. Sign out and sign in again.",
  403: "You are not allowed to do that.",
  429: "The agents are busy with other questions. Try again in a moment.",
  503: "The question was not started, because it could not be recorded. Nothing was done.",
};

async function call(base: string, token: string, path: string, body?: unknown): Promise<Response> {
  if (!base) throw new AgentsProblem("The agents are not connected to this console.");
  try {
    return await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      // An answer that sends us elsewhere is not followed: the token goes only to the address in the settings.
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new AgentsProblem("The agents did not answer. They may be starting, or not running.");
  }
}

function refused(response: Response): AgentsProblem {
  return new AgentsProblem(WORDS[response.status] ?? `The agents answered with an error (${response.status}).`);
}

/** Start a run. Returns its id. */
export async function ask(token: string, question: string): Promise<string> {
  const response = await call(config().agentsUrl, token, "/v1/asks", { question });
  if (response.status !== 202) throw refused(response);
  const { run_id: id } = (await response.json()) as { run_id?: unknown };
  if (typeof id !== "string" || !RUN_ID.test(id))
    throw new AgentsProblem("The agents gave an answer this console cannot read.");
  return id;
}

/** The newest runs of this person's tenant. */
export async function recentRuns(token: string): Promise<Run[]> {
  const response = await call(config().clioUrl, token, "/v1/runs?limit=20");
  if (!response.ok) throw refused(response);
  return ((await response.json()) as { runs: Run[] }).runs;
}

/** One run with every step. Null when there is no such run for this person. */
export async function readRun(token: string, id: string): Promise<Recorded | null> {
  if (!RUN_ID.test(id)) return null;
  const response = await call(config().clioUrl, token, `/v1/runs/${id}`);
  if (response.status === 404) return null;
  if (!response.ok) throw refused(response);
  return (await response.json()) as Recorded;
}

/** An admin's go or no-go. False when the run was no longer waiting for exactly this. */
export async function decide(
  token: string,
  id: string,
  fingerprint: string,
  go: boolean,
  reason: string,
): Promise<boolean> {
  const response = await call(config().agentsUrl, token, `/v1/runs/${id}/decision`, { fingerprint, go, reason });
  if (response.status === 409) return false;
  if (!response.ok) throw refused(response);
  return true;
}
