import { describe, expect, it } from "vitest";
import {
  askedBy,
  FINGERPRINT,
  inProgress,
  MAX_QUESTION,
  parseQuestion,
  type Recorded,
  RUN_ID,
  stepName,
  wantedBy,
} from "../../src/lib/ask-rules";

const fingerprint = "a".repeat(64);

function recorded(status: Recorded["run"]["status"], events: Recorded["events"] = []): Recorded {
  const run = {
    id: "r-1",
    asked_by: "u-1",
    question: "Restart checkout",
    status,
    started: "",
    finished: null,
    answer: "",
  };
  return { run, events, intact: true };
}

function step(kind: string, data: Record<string, unknown> = {}) {
  return { seq: 1, time: "", actor: "ask", kind, text: "", data };
}

describe("a question", () => {
  it("is trimmed and accepted", () => {
    expect(parseQuestion("  Why is checkout slow?  ")).toEqual({ question: "Why is checkout slow?" });
  });

  it("must have something in it, and not too much", () => {
    for (const empty of ["", "   ", null, undefined, 42]) expect(parseQuestion(empty)).toBe("Type a question first.");
    expect(parseQuestion("x".repeat(MAX_QUESTION))).toEqual({ question: "x".repeat(MAX_QUESTION) });
    expect(parseQuestion("x".repeat(MAX_QUESTION + 1))).toMatch(/at most/);
  });
});

describe("what goes into an address or a decision", () => {
  it("a run id can never be a path", () => {
    for (const good of ["r-5c034f2cfc1b6d4b", "r_1", "A1"]) expect(RUN_ID.test(good)).toBe(true);
    for (const bad of ["", "../r-1", "r-1/decision", "r 1", "r-1?x=1", "a".repeat(65)])
      expect(RUN_ID.test(bad)).toBe(false);
  });

  it("a fingerprint is exactly 64 hex characters", () => {
    expect(FINGERPRINT.test(fingerprint)).toBe(true);
    for (const bad of ["a".repeat(63), "A".repeat(64), "g".repeat(64), `${fingerprint}0`])
      expect(FINGERPRINT.test(bad)).toBe(false);
  });
});

describe("the change a run is waiting on", () => {
  const wanted = {
    fingerprint,
    tool: "kubernetes.restart_deployment",
    arguments: { namespace: "demo", name: "hello" },
    risk: "medium",
  };

  it("is read from the last approval_wanted step", () => {
    const older = step("approval_wanted", { ...wanted, fingerprint: "b".repeat(64) });
    const found = wantedBy(
      recorded("waiting_for_a_person", [older, step("decision"), step("approval_wanted", wanted)]),
    );
    expect(found).toEqual({ ...wanted, score: null, reasons: [], checks: [] });
  });

  it("carries the score and the reasons the agent service worked out", () => {
    const reasons = [
      { points: 20, why: "kubernetes.restart_deployment starts at 20" },
      { points: 25, why: "only one copy runs, so there is nothing to take over while it changes" },
    ];
    const found = wantedBy(
      recorded("waiting_for_a_person", [step("approval_wanted", { ...wanted, score: 45, reasons })]),
    );
    expect(found).toMatchObject({ risk: "medium", score: 45, reasons });
  });

  it("shows a risk word it does not know as high, and drops a score or reasons that are not what they should be", () => {
    for (const risk of ["none", "LOW", "low hidden", "", 3, undefined]) {
      const odd = step("approval_wanted", { ...wanted, risk, score: 250, reasons: "none at all" });
      expect(wantedBy(recorded("waiting_for_a_person", [odd]))).toMatchObject({
        risk: "high",
        score: null,
        reasons: [],
      });
    }
    const mixed = [{ points: 20, why: "kept" }, { points: "20", why: "no" }, { why: "no points" }, null, "text"];
    const long = Array.from({ length: 40 }, (_, n) => ({ points: 1.4, why: `reason ${n} ${"x".repeat(400)}` }));
    const found = wantedBy(
      recorded("waiting_for_a_person", [
        step("approval_wanted", { ...wanted, risk: "low", reasons: [...mixed, ...long] }),
      ]),
    );
    expect(found?.risk).toBe("low");
    expect(found?.reasons).toHaveLength(12);
    expect(found?.reasons[0]).toEqual({ points: 20, why: "kept" });
    expect(found?.reasons[1]).toEqual({ points: 1, why: `reason 0 ${"x".repeat(400)}`.slice(0, 200) });
  });

  it("is nothing unless the run is waiting right now", () => {
    for (const status of ["running", "done", "refused", "failed"] as const) {
      expect(wantedBy(recorded(status, [step("approval_wanted", wanted)]))).toBeNull();
    }
  });

  it("is nothing when the record has no usable fingerprint, so no button is shown for it", () => {
    expect(wantedBy(recorded("waiting_for_a_person", []))).toBeNull();
    expect(
      wantedBy(recorded("waiting_for_a_person", [step("approval_wanted", { ...wanted, fingerprint: "nope" })])),
    ).toBeNull();
  });
});

describe("words on the run page", () => {
  it("keeps looking only while a run can still change", () => {
    expect([inProgress("running"), inProgress("waiting_for_a_person")]).toEqual([true, true]);
    expect([inProgress("done"), inProgress("refused"), inProgress("failed")]).toEqual([false, false, false]);
  });

  it("names every kind of step, and shows an unknown kind as it is", () => {
    expect(stepName("tool_call")).toBe("Wants a tool");
    expect(stepName("something_new")).toBe("something_new");
  });

  it("says who asked by name when the record has one", () => {
    expect(askedBy(recorded("done", [step("asked", { name: "Asha" })]))).toBe("Asha");
    expect(askedBy(recorded("done", [step("asked")]))).toBe("u-1");
  });
});
