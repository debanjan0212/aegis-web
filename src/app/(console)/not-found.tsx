import Link from "next/link";

// Next.js has a page of its own for this. It styles itself inline, which the content security policy refuses,
// so the console brings its own.
export default function NotFound() {
  return (
    <div className="panel max-w-xl">
      <h1>Nothing here</h1>
      <p className="mt-3 text-mute">There is no such page, or it is not yours to see.</p>
      <Link className="button quiet mt-5" href="/overview">
        Back to Overview
      </Link>
    </div>
  );
}
