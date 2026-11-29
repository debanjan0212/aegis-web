// A stand-in for the agent service and the flight recorder, for the browser tests only.
//
// It speaks the same addresses and shapes as aegis-agents and clio, and follows two fixed rules: a question with
// "restart" in it waits for an admin, any other question is answered at once. It trusts whatever token it is
// given (it only reads the name and the groups from it). The real services, with their real checks, are tested
// together on a cluster in aegis-deploy. This file tests the console's pages.

import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";

const runs = new Map();

function person(request) {
  try {
    const token = (request.headers.authorization ?? "").replace(/^Bearer /, "");
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    const groups = (claims.groups ?? []).map((group) => String(group).replace(/^\//, ""));
    return { id: claims.sub, name: claims.name ?? claims.preferred_username ?? "", admin: groups.includes("admin") };
  } catch {
    return null;
  }
}

function add(recorded, kind, text, actor = "ask", data = {}) {
  const { run, events } = recorded;
  events.push({ run_id: run.id, seq: events.length + 1, time: new Date().toISOString(), actor, kind, text, data });
}

function finish(recorded, toolResult, answer) {
  add(recorded, "tool_result", toolResult, "ask", { ok: true, set_aside: [] });
  add(recorded, "model", "asked the model");
  add(recorded, "answer", answer);
  Object.assign(recorded.run, { status: "done", answer, finished: new Date().toISOString() });
}

function ask(asker, question) {
  const run = { id: `r-${randomBytes(8).toString("hex")}`, asked_by: asker.id, question, status: "running" };
  const recorded = {
    run: { ...run, started: new Date().toISOString(), finished: null, answer: "" },
    events: [],
    intact: true,
  };
  runs.set(run.id, recorded);
  add(recorded, "asked", question, asker.id, { name: asker.name });
  add(recorded, "model", "asked the model");
  if (/restart/i.test(question)) {
    const wanted = {
      tool: "kubernetes.restart_deployment",
      arguments: { namespace: "demo", name: "hello" },
      risk: "medium",
    };
    wanted.fingerprint = createHash("sha256").update(JSON.stringify(wanted)).digest("hex");
    wanted.score = 45;
    wanted.reasons = [
      { points: 20, why: "kubernetes.restart_deployment starts at 20" },
      { points: 25, why: "only one copy runs, so there is nothing to take over while it changes" },
    ];
    wanted.checks = [{ check: "Nothing protected is touched", ok: true, detail: "nothing" }];
    add(recorded, "tool_call", "kubernetes.restart_deployment namespace=demo name=hello");
    add(recorded, "verdict", "needs a person");
    add(
      recorded,
      "approval_wanted",
      "waiting for an admin to approve: kubernetes.restart_deployment namespace=demo name=hello",
      "ask",
      wanted,
    );
    recorded.run.status = "waiting_for_a_person";
  } else {
    add(recorded, "tool_call", "kubernetes.list_pods namespace=demo");
    add(recorded, "verdict", "allowed");
    finish(
      recorded,
      "hello-6f7d9c-abcde  Running  ready 1/1  restarts 0",
      "One pod is running in demo: hello-6f7d9c-abcde.",
    );
  }
  return run.id;
}

function decide(recorded, decider, { fingerprint, go, reason }) {
  const waiting = recorded?.events.findLast((event) => event.kind === "approval_wanted");
  if (recorded?.run.status !== "waiting_for_a_person" || waiting.data.fingerprint !== fingerprint) return false;
  add(recorded, "decision", go ? "go" : `no-go: ${reason || "no reason given"}`, decider.id, { go, fingerprint });
  if (go)
    finish(
      recorded,
      "restart of deployment hello in namespace demo has started.",
      "I restarted hello after it was approved.",
    );
  else Object.assign(recorded.run, { status: "refused", finished: new Date().toISOString() });
  return true;
}

createServer(async (request, response) => {
  const reply = (status, body) =>
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  const path = new URL(request.url, "http://stand-in").pathname;
  if (path === "/healthz") return reply(200, { status: "ok" });
  const caller = person(request);
  if (!caller) return reply(401, { error: { code: "not_signed_in" } });

  let body = {};
  if (request.method === "POST") {
    let text = "";
    for await (const chunk of request) text += chunk;
    body = JSON.parse(text || "{}");
  }
  const [, , kind, id, action] = path.split("/");
  if (request.method === "POST" && path === "/v1/asks") return reply(202, { run_id: ask(caller, body.question) });
  if (request.method === "GET" && path === "/v1/runs") {
    return reply(200, { runs: [...runs.values()].map((recorded) => recorded.run).reverse() });
  }
  if (request.method === "GET" && kind === "runs" && id && !action) {
    return runs.has(id) ? reply(200, runs.get(id)) : reply(404, { error: { code: "no_such_run" } });
  }
  if (request.method === "POST" && kind === "runs" && action === "decision") {
    if (!caller.admin) return reply(403, { error: { code: "admins_only" } });
    return decide(runs.get(id), caller, body)
      ? reply(200, { recorded: true })
      : reply(409, { error: { code: "nothing_waiting" } });
  }
  return reply(404, { error: { code: "not_found" } });
}).listen(8089, "127.0.0.1");
