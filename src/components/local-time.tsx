"use client";

import { useEffect, useState } from "react";

/** A time in the reader's own time zone. The server does not know that zone, so it sends UTC and the browser corrects it. */
export function LocalTime({ iso }: { iso: string }) {
  const [text, setText] = useState(`${new Date(iso).toLocaleString("en-GB", { timeZone: "UTC" })} UTC`);
  useEffect(() => {
    setText(new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }));
  }, [iso]);
  return <time dateTime={iso}>{text}</time>;
}
