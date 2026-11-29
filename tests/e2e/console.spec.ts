// One story, told in order, against a real Keycloak in a real browser:
// the first admin signs in, invites someone, that person can look but not manage, and signing out really ends it.
//
// Before it starts there must be an admin who was created by add_users.py in aegis-deploy
// and has not opened their invite email yet. `make e2e` creates a new one for every run.

import { randomBytes } from "node:crypto";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { fromChunks, SESSION_COOKIE, SESSION_SECONDS, type Session, seal, toChunks, unseal } from "../../src/lib/seal";

const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";
const ADMIN = process.env.E2E_ADMIN ?? "e2e-admin@example.com";
const run = Date.now().toString(36);
const READER = `e2e-reader-${run}@example.com`;
const INTRUDER = `e2e-intruder-${run}@example.com`;

// Passwords are made new for every run and are never written anywhere.
const passwords: Record<string, string> = {
  [ADMIN]: `${randomBytes(15).toString("base64url")}aA1`,
  [READER]: `${randomBytes(15).toString("base64url")}aA1`,
};

test.describe.configure({ mode: "serial" });

let admin: Page;
let reader: Page;
let inviteRequest: { url: string; headers: Record<string, string>; body: string };
const complaints: string[] = [];

async function emailsTo(email: string): Promise<{ ID: string }[]> {
  const response = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  return (await response.json()).messages;
}

/** The link in the invite email Keycloak sent to this address. */
async function inviteLink(email: string): Promise<string> {
  await expect.poll(async () => (await emailsTo(email)).length, { message: `an email to ${email}` }).toBe(1);
  const [{ ID }] = await emailsTo(email);
  const message = await (await fetch(`${MAILPIT}/api/v1/message/${ID}`)).json();
  return message.Text.match(/http\S+action-token\S+/)[0];
}

/** What the invited person does: open the link in the email and choose a password. */
async function acceptInvite(browser: Browser, email: string): Promise<void> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(await inviteLink(email));
  await page.getByRole("link", { name: /click here to proceed/i }).click();
  await page.locator("#password-new").fill(passwords[email]);
  await page.locator("#password-confirm").fill(passwords[email]);
  await page.locator('[type="submit"]').click();
  await expect(page.getByText("Your account has been updated")).toBeVisible();
  await context.close();
}

/** Signs in through the console's own button, in a browser that has never seen this person. */
async function signIn(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") complaints.push(`${page.url()}: ${message.text()}`);
  });
  page.on("pageerror", (problem) => complaints.push(`${page.url()}: ${problem.message}`));

  await page.goto("/");
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.locator("#username").fill(email);
  await page.locator("#password").fill(passwords[email]);
  await page.locator("#kc-login").click();
  await page.waitForURL("**/overview");
  return page;
}

async function sessionOf(page: Page): Promise<Session> {
  const cookies = await page.context().cookies();
  const sealed = fromChunks(SESSION_COOKIE, (name) => cookies.find((cookie) => cookie.name === name)?.value);
  const session = await unseal<Session>(sealed, process.env.E2E_SESSION_SECRET ?? "");
  if (!session) throw new Error("This browser has no session the test can open.");
  return session;
}

/** Rewrites the session so its token looks about to run out. The next page load then renews it at Keycloak. */
async function ageSession(page: Page, baseURL: string | undefined): Promise<void> {
  const aged = { ...(await sessionOf(page)), accessExpiresAt: Math.floor(Date.now() / 1000) + 5 };
  const sealed = await seal(aged, process.env.E2E_SESSION_SECRET ?? "", SESSION_SECONDS);
  const cookies = toChunks(SESSION_COOKIE, sealed).filter((cookie) => cookie.value);
  await page.context().addCookies(cookies.map((cookie) => ({ ...cookie, url: baseURL, httpOnly: true })));
}

const shot = (name: string) => ({ path: `test-results/screens/${name}.png`, fullPage: true });

test("the first admin sets a password from the invite email and signs in", async ({ browser }) => {
  await acceptInvite(browser, ADMIN);
  admin = await signIn(browser, ADMIN);

  await expect(admin.getByRole("main").getByText(ADMIN)).toBeVisible();
  await expect(admin.getByRole("main").locator(".mark")).toHaveText("admin");
  await admin.screenshot(shot("overview-admin"));
});

test("the session cookie is hidden from scripts and stays on this site", async () => {
  const cookies = (await admin.context().cookies()).filter((cookie) => cookie.name.startsWith("aegis_session"));
  expect(cookies.length).toBeGreaterThan(0);
  for (const cookie of cookies) {
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("Lax");
    expect(cookie.value).not.toContain(ADMIN);
  }
  expect(await admin.evaluate(() => document.cookie)).not.toContain("aegis_session");
});

test("an admin invites someone with read access, and Keycloak emails them", async () => {
  await admin.getByRole("navigation").getByRole("link", { name: "People" }).click();
  await admin.getByLabel("Email").fill(READER);
  await admin.getByLabel("First name").fill("Ravi");
  await admin.getByLabel("Last name").fill("Kumar");

  const sent = admin.waitForRequest((request) => request.method() === "POST" && "next-action" in request.headers());
  await admin.getByRole("button", { name: "Send invite", exact: true }).click();
  const request = await sent;
  inviteRequest = { url: request.url(), headers: await request.allHeaders(), body: request.postData() ?? "" };

  await expect(admin.getByText(`Invite sent to ${READER}`)).toBeVisible();
  const row = admin.getByRole("row", { name: READER });
  await expect(row.locator(".mark")).toHaveText("read");
  await expect(row).toContainText("Invited");
  await admin.screenshot(shot("people-admin"));

  expect(await inviteLink(READER)).toContain("/realms/aegis/");
});

test("an admin has no button to change their own access", async () => {
  await expect(admin.getByRole("row", { name: ADMIN }).getByRole("button")).toHaveCount(0);
});

test("the invited person signs in and can look, but not manage people", async ({ browser }) => {
  await acceptInvite(browser, READER);
  reader = await signIn(browser, READER);

  await expect(reader.getByRole("main").locator(".mark")).toHaveText("read");
  await expect(reader.getByRole("link", { name: /people/i })).toHaveCount(0);
  await reader.screenshot(shot("overview-read"));

  await reader.goto("/people");
  await expect(reader.getByText("Only an admin can manage people")).toBeVisible();
  await expect(reader.getByRole("button", { name: /invite/i })).toHaveCount(0);
});

test("a reader who sends the admin's own invite request by hand still creates nobody", async () => {
  // The same request the admin's browser made, with another address in it, sent with the reader's session.
  expect(inviteRequest.body).toContain(READER);
  const { cookie: _adminsCookie, "content-length": _length, ...headers } = inviteRequest.headers;
  const answer = await reader.context().request.post(inviteRequest.url, {
    headers,
    data: inviteRequest.body.replaceAll(READER, INTRUDER),
  });
  expect(answer.ok()).toBe(false);

  await admin.reload();
  await expect(admin.getByRole("row", { name: READER })).toBeVisible();
  await expect(admin.getByText(INTRUDER)).toHaveCount(0);
  expect(await emailsTo(INTRUDER)).toHaveLength(0);
});

test("a reader asks the agents a question and reads the answer and every step", async () => {
  await reader.getByRole("navigation").getByRole("link", { name: "Ask" }).click();
  await reader.getByLabel("Your question").fill("What is running in the demo namespace?");
  await reader.getByRole("button", { name: "Ask" }).click();
  await reader.waitForURL("**/runs/r-*");

  await expect(reader.getByTestId("status")).toHaveText("Answered");
  await expect(reader.getByTestId("answer")).toContainText("hello-6f7d9c-abcde");
  await expect(reader.getByTestId("intact")).toHaveText("Record intact");
  await expect(reader.locator(".steps li")).toHaveCount(7);
  await expect(reader.locator(".steps li").first()).toContainText("What is running in the demo namespace?");
  await expect(reader.getByText("Asked by")).toContainText("Asked by");
  await reader.screenshot(shot("run-answered"));
});

test("a change waits for an admin: the reader who asked cannot approve it, the admin can", async () => {
  await reader.goto("/ask");
  await reader.getByLabel("Your question").fill("Please restart hello in demo");
  await reader.getByRole("button", { name: "Ask" }).click();
  await reader.waitForURL("**/runs/r-*");

  await expect(reader.getByTestId("status")).toHaveText("Waiting for an admin");
  await expect(reader.locator(".approval")).toContainText("kubernetes.restart_deployment namespace=demo name=hello");
  await expect(reader.locator(".approval")).toContainText("Only an admin can approve or refuse it");
  await expect(reader.getByTestId("risk")).toHaveText("Medium risk45 of 100");
  await expect(reader.locator(".reasons li")).toHaveText([
    "+20kubernetes.restart_deployment starts at 20",
    "+25only one copy runs, so there is nothing to take over while it changes",
  ]);
  await expect(reader.getByRole("button", { name: "Approve" })).toHaveCount(0);

  await admin.goto(reader.url());
  await admin.screenshot(shot("run-waiting"));
  await admin.getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText("Approved. The change is being made now.")).toBeVisible();
  await expect(admin.getByTestId("status")).toHaveText("Answered");
  await expect(admin.locator(".steps li.decision")).toContainText("go");

  // The reader never reloaded. Their page was asking again by itself while the run could still change.
  await expect(reader.getByTestId("status")).toHaveText("Answered");
  await expect(reader.getByTestId("answer")).toContainText("after it was approved");
});

test("an admin refuses a change, and the questions asked so far are listed", async () => {
  await admin.goto("/ask");
  await admin.getByLabel("Your question").fill("restart hello again");
  await admin.getByRole("button", { name: "Ask" }).click();
  await admin.waitForURL("**/runs/r-*");
  await admin.getByRole("button", { name: "Refuse" }).click();
  await expect(admin.getByText("Refused. Nothing was changed.")).toBeVisible();
  await expect(admin.getByTestId("status")).toHaveText("Refused by an admin");
  await expect(admin.getByRole("button", { name: "Approve" })).toHaveCount(0);

  await admin.goto("/ask");
  await expect(admin.locator(".runs li")).toHaveCount(3);
  await expect(admin.locator(".runs li").first()).toContainText("restart hello again");
  await expect(admin.locator(".runs li").first()).toContainText("Refused by an admin");
  await admin.screenshot(shot("ask"));

  // A run that does not exist gets the console's own "nothing here" page, which must not style itself inline:
  // the content security policy refuses that, and the page Next.js brings does it.
  const missing = await admin.context().request.get("/runs/r-no-such-run");
  expect(missing.status()).toBe(404);
  const page = await missing.text();
  expect(page).toContain("Nothing here");
  expect(page).not.toMatch(/ style="/);
  await admin.goto("/people");
});

test("an admin changes someone's access", async () => {
  const row = admin.getByRole("row", { name: READER });
  await row.getByRole("button", { name: "Make admin" }).click();

  await expect(admin.getByText("Access changed")).toBeVisible();
  await expect(row.locator(".mark")).toHaveText("admin");
  await expect(row.getByRole("button", { name: "Make read" })).toBeVisible();
});

test("a token that is about to run out is renewed, and Keycloak accepts the new one", async ({ baseURL }) => {
  await ageSession(admin, baseURL);
  await admin.reload();

  // Listing people needs a token Keycloak accepts, so this row proves the renewed one works.
  await expect(admin.getByRole("row", { name: READER })).toBeVisible();
  const secondsLeft = (await sessionOf(admin)).accessExpiresAt - Date.now() / 1000;
  expect(secondsLeft).toBeGreaterThan(60);
});

test("a changed group reaches a console that is already open when its token is renewed", async ({ baseURL }) => {
  await ageSession(reader, baseURL);
  await reader.goto("/overview");

  await expect(reader.getByRole("main").locator(".mark")).toHaveText("admin");
  await expect(reader.getByRole("navigation").getByRole("link", { name: "People" })).toBeVisible();
});

test("signing out ends the session in the console and at Keycloak", async () => {
  await admin.getByRole("button", { name: "Sign out" }).click();
  await admin.waitForURL("**/sign-in");
  await admin.screenshot(shot("sign-in"));

  await admin.goto("/people");
  await expect(admin).toHaveURL(/\/sign-in\?returnTo=%2Fpeople$/);

  // Keycloak asks for the password again, so its own session is over too.
  await admin.getByRole("link", { name: "Sign in" }).click();
  await expect(admin.locator("#password")).toBeVisible();
});

test("a made-up session cookie gets nobody in", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: "aegis_session.0", value: "made-up", url: baseURL }]);
  const page = await context.newPage();
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/sign-in/);
  await context.close();
});

test("a link that tries to send people to another site after sign-in is ignored", async ({ page }) => {
  // The second one is a slash, a tab, a slash: it looks like a path, and a browser reads it as another site.
  for (const address of ["https://example.org/somewhere", "/%09/example.org"]) {
    await page.goto(`/sign-in?returnTo=${address}`);
    const link = page.getByRole("link", { name: "Sign in" });
    await expect(link).toHaveAttribute("href", "/auth/login?returnTo=%2Foverview");
  }
});

test("pages are sent with the security headers", async ({ request }) => {
  const headers = (await request.get("/sign-in")).headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[\w+/=]+' 'strict-dynamic';/);
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("unsafe-inline");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("no console page logged an error or broke the content security policy", async ({ baseURL }) => {
  expect(complaints.filter((complaint) => complaint.startsWith(baseURL ?? ""))).toEqual([]);
});
