import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

// The browser tests are one story told in order (tests/e2e/console.spec.ts), in the Google Chrome on this machine.
// They need Keycloak and the mail catcher from aegis-deploy, and a built console. `make e2e` arranges all three.

// A session key that lives for this run only. The tests get it too, so one of them can age a session.
// Playwright loads this file again in each worker, so the first value is kept.
process.env.E2E_SESSION_SECRET ??= randomBytes(32).toString("hex");

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    // A trace records what was typed, passwords included, so none is kept where the report is uploaded.
    trace: process.env.CI ? "off" : "retain-on-failure",
  },
  webServer: [
    {
      // `make e2e-image` puts the console's container here, so the same tests run against the image.
      command: process.env.E2E_SERVER ?? "npm start",
      url: "http://localhost:3000/sign-in",
      // Always its own console, started with the key above. Stop `make dev` first.
      reuseExistingServer: false,
      env: {
        HOSTNAME: "127.0.0.1",
        SESSION_SECRET: process.env.E2E_SESSION_SECRET,
        AGENTS_URL: "http://127.0.0.1:8089",
        CLIO_URL: "http://127.0.0.1:8089",
      },
    },
    {
      // In place of the agent service and the flight recorder. See the top of the file for what it does and does not prove.
      command: "node tests/e2e/stand-in-agents.mjs",
      url: "http://127.0.0.1:8089/healthz",
      reuseExistingServer: false,
    },
  ],
});
