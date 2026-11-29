"use client";

import { useActionState } from "react";
import { type InviteResult, invite } from "./actions";

export function InviteForm() {
  const [result, action, sending] = useActionState<InviteResult, FormData>(invite, null);

  return (
    <form action={action} className="grid gap-4">
      <label className="field">
        <span className="text-sm text-mute">Email</span>
        <input type="email" name="email" autoComplete="off" required />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">
          <span className="text-sm text-mute">First name</span>
          <input type="text" name="firstName" autoComplete="off" required />
        </label>
        <label className="field">
          <span className="text-sm text-mute">Last name</span>
          <input type="text" name="lastName" autoComplete="off" required />
        </label>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm text-mute">Access</legend>
        <label className="choice">
          <input type="radio" name="role" value="read" defaultChecked />
          <span className="mark read">read</span>
          <span className="text-sm text-mute">can look</span>
        </label>
        <label className="choice">
          <input type="radio" name="role" value="admin" />
          <span className="mark admin">admin</span>
          <span className="text-sm text-mute">can change things</span>
        </label>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <button className="button" type="submit" disabled={sending}>
          {sending ? "Sending" : "Send invite"}
        </button>
      </div>
      <p className={result ? `notice ${result.ok ? "" : "problem"}` : "sr-only"} role="status">
        {result?.message}
      </p>
    </form>
  );
}
