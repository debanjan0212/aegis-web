import Link from "next/link";

// For an address outside the console's own pages. See (console)/not-found.tsx for why the console has its own.
export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <div className="panel">
        <h1>Nothing here</h1>
        <p className="mt-3 text-mute">There is no such page.</p>
        <Link className="button quiet mt-5" href="/">
          Go to the console
        </Link>
      </div>
    </main>
  );
}
