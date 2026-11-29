"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While a run can still change, ask the server for the page again every second and a half. */
export function Refresher({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
