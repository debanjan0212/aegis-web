"use client";

export default function ConsoleError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel max-w-xl">
      <h1>That did not work</h1>
      <p className="mt-3 text-mute">
        The console could not get what this page needs. The sign-in service may be down, or your access may have
        changed.
      </p>
      <button className="button quiet mt-5" type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
