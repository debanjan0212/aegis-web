"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A link in the top bar that knows when it is the page you are on. */
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const here = usePathname() === href;
  return (
    <Link href={href} aria-current={here ? "page" : undefined}>
      {children}
    </Link>
  );
}
