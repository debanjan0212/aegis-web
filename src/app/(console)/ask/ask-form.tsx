"use client";

import { useActionState } from "react";
import { MAX_QUESTION } from "@/lib/ask-rules";
import { type AskResult, askQuestion } from "./actions";

export function AskForm() {
  const [result, action, asking] = useActionState<AskResult, FormData>(askQuestion, null);

  return (
    <form action={action} className="grid gap-4">
      <label className="field">
        <span className="text-sm text-mute">Your question</span>
        <textarea
          name="question"
          rows={3}
          maxLength={MAX_QUESTION}
          placeholder="What is running in the demo namespace?"
          required
        />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button className="button" type="submit" disabled={asking}>
          {asking ? "Asking" : "Ask"}
        </button>
        <span className="text-sm text-mute">
          The agents look before they answer. A change always waits for an admin.
        </span>
      </div>
      <p className={result ? "notice problem" : "sr-only"} role="status">
        {result?.message}
      </p>
    </form>
  );
}
