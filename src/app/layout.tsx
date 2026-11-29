import type { Metadata } from "next";
import { connection } from "next/server";
import "@fontsource-variable/sora";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Aegis console", template: "%s | Aegis console" },
  description: "One sign-in for the Aegis family: the war room, the agent fleet and the tools around them.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page is built per request. The security policy carries a new nonce each time, and a stored page could not.
  await connection();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
