# aegis-web

The Aegis console. People sign in here once, through Keycloak. An admin invites people and decides who can change things and who can only look.

![ci](https://github.com/debanjan0212/aegis-web/actions/workflows/ci.yml/badge.svg) ![security](https://github.com/debanjan0212/aegis-web/actions/workflows/security.yml/badge.svg)

![The sign-in page](docs/sign-in.png)

```text
  browser  --Sign in-->  console (this repository)  --sends you to-->  Keycloak (from aegis-deploy)
                              |                                             ^
                              +---- People page, with the admin's own token --+
```

## Runbook: the console on your laptop

### Before you start

1. Have Keycloak running with at least one admin. Follow the runbook in [aegis-deploy](https://github.com/debanjan0212/aegis-deploy) up to `make users`, and let one person in the `admin` group set a password from their invite email. The console cannot create the first admin. The users script does that.

   If your Keycloak was started before pull request 2 of aegis-deploy, rebuild it there with `make reset && make up && make users`. The older realm sends two emails for each invite and refuses the People page.

2. Install the tools.

   | Tool               | Version                                 | Check            |
   | ------------------ | --------------------------------------- | ---------------- |
   | Node.js            | 22 or newer. CI uses 24                 | `node --version` |
   | make, openssl, git | any                                     | `make --version` |
   | Google Chrome      | any recent one, and only for `make e2e` |                  |

3. Keep port 3000 free on your machine.

4. Get the code, in the same folder that holds `aegis-deploy`.

   ```bash
   git clone https://github.com/debanjan0212/aegis-web
   cd aegis-web
   ```

### Do it

1. Install the packages. This installs exactly what `package-lock.json` lists.

   ```bash
   make install
   ```

2. Start the console.

   ```bash
   make dev
   ```

   The first run creates `.env.local` with a new session key. Git ignores that file.

3. Open http://localhost:3000 and press Sign in. You type your password on Keycloak's page, at `localhost:8080`, and land on Overview. It shows your name, your access and where sign-in happens.

4. Invite someone. Open People, fill in their email and name, choose `read` or `admin`, and press Send invite.

   ![The People page](docs/people.png)

   Keycloak emails them a link that works for three days. On a laptop the email lands in the mail catcher at http://localhost:8025. They open the link, choose a password, and sign in at http://localhost:3000.

### After

1. Know what each group gets.

   | Group   | Overview                           | People                                                                              |
   | ------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
   | `admin` | Yes                                | Invite, resend an invite, move someone between `admin` and `read`                   |
   | `read`  | Yes                                | Not in the menu. The address `/people` answers that only an admin can manage people |
   | neither | A note to ask an admin for a group | No                                                                                  |

2. Change someone's access. On People, press Make admin or Make read on their row. A console they already have open picks it up within five minutes. Your own row has no button.

3. Send an invite again. Press Resend invite on the row of anyone whose status is Invited.

4. Remove someone in Keycloak's admin screen, at http://localhost:8080/admin under Users. The console does not delete or switch off accounts yet.

5. Sign out. It ends the session in the console and in Keycloak, so the next person at that browser has to type a password.

6. Run the built console, the way a server would.

   ```bash
   make start
   ```

7. Run it as a container. Every new version is published as `ghcr.io/debanjan0212/aegis-web:<version>`, for amd64 and arm64. `make image` builds the same image on your machine as `aegis-web:local`. The container needs these settings. On a cluster, [aegis-deploy](https://github.com/debanjan0212/aegis-deploy) installs it next to Keycloak.

   ```bash
   docker run --rm --read-only -p 3000:3000 -e SESSION_SECRET="$(openssl rand -hex 32)" ghcr.io/debanjan0212/aegis-web:0.1.0
   ```

   | Setting            | What it is                                                                                         | Default                                               |
   | ------------------ | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
   | `SESSION_SECRET`   | The key that seals the session cookie. 32 characters or more. Make one with `openssl rand -hex 32` | none, and the console will not serve pages without it |
   | `OIDC_ISSUER`      | Where sign-in happens. It must use https, unless it is on localhost                                | `http://localhost:8080/realms/aegis`                  |
   | `OIDC_CLIENT_ID`   | The name the provider knows the console by                                                         | `aegis-web`                                           |
   | `APP_URL`          | The address people type to reach the console. Cookies are marked secure when it starts with https  | `http://localhost:3000`                               |
   | `HOSTNAME`, `PORT` | Where the server listens                                                                           | all addresses, 3000                                   |

   In Keycloak, open Clients, `aegis-web`, and add `<APP_URL>/*` to the valid redirect addresses and `<APP_URL>` to the web origins.

8. Sign in with Okta or Microsoft Entra in place of Keycloak. Set `OIDC_ISSUER` and `OIDC_CLIENT_ID`, register `<APP_URL>/auth/callback` with the provider as a public client with PKCE, and have it send a `groups` field that holds `admin` or `read`. Sign-in is written to the OpenID Connect standard, and so far it has only been run against Keycloak. The People page talks to Keycloak's own admin API and does not work with another provider yet.

### If something goes wrong

| What you see                                                             | Why                                                                                                                   | Fix                                                                                       |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| "The sign-in service did not answer"                                     | Keycloak is not running, or `OIDC_ISSUER` points somewhere else                                                       | `make up` in aegis-deploy                                                                 |
| "That sign-in did not complete"                                          | More than ten minutes passed on Keycloak's page, or the browser refused the cookie                                    | Press Sign in again                                                                       |
| Every page is an error and the terminal says `SESSION_SECRET is missing` | The console has no session key                                                                                        | `make dev` and `make start` create one. On a server, set it                               |
| Keycloak says "Invalid parameter: redirect_uri"                          | `APP_URL` is not among the client's redirect addresses                                                                | Add it in Keycloak under Clients, `aegis-web`                                             |
| Overview says "no group"                                                 | The account is in neither `admin` nor `read`                                                                          | An admin presses Make read or Make admin on People                                        |
| People says "Keycloak refused to list people"                            | Your group changed a few minutes ago, or the realm is older than pull request 2 of aegis-deploy                       | Sign out and in again. If it stays, `make reset && make up && make users` in aegis-deploy |
| An invited person gets a second email asking them to verify              | The realm is older than pull request 2 of aegis-deploy                                                                | Same rebuild as above                                                                     |
| "the invite email could not be sent"                                     | Keycloak has no working mail server                                                                                   | Fix it in Keycloak under Realm settings, Email. Then press Resend invite                  |
| You are back at the sign-in page after a break                           | Keycloak ends a session after 30 minutes without use and after 10 hours in total. The console's own limit is 12 hours | Sign in again. The Keycloak limits are under Realm settings, Sessions                     |
| `make e2e` cannot find `../aegis-deploy`                                 | The two folders are not side by side                                                                                  | `make e2e DEPLOY=/path/to/aegis-deploy`                                                   |
| `make e2e` says port 3000 is already used                                | The browser tests start their own console                                                                             | Stop `make dev` or `make start` first                                                     |
| `make e2e` says Chrome is not found                                      | The browser tests use the Google Chrome on your machine                                                               | Install Google Chrome                                                                     |

## How sign-in works

- The console holds no password and no client secret. Sign-in is OpenID Connect with PKCE, and the password is typed on the provider's page.
- After sign-in the session lives in an encrypted cookie that scripts cannot read. Nothing is kept on the server, so several copies of the console can run side by side.
- Access comes from the `groups` field of the sign-in token: `admin` or `read`.
- The People page calls Keycloak with the signed-in admin's own token. The console has no admin account of its own, and Keycloak's records show who invited or moved whom.
- The token is renewed in the background when it has under a minute left, about every five minutes. That is also when a changed group arrives.

## Where things are

```text
src/proxy.ts                  runs before every page: the security policy, and keeping the session alive
src/lib/oidc.ts               sign-in with any OpenID Connect provider
src/lib/seal.ts               the encrypted session cookie
src/lib/keycloak-admin.ts     people management. The one file that is Keycloak only
src/lib/rules.ts              small decisions: who is an admin, which addresses are safe
src/app/sign-in/              the sign-in page
src/app/auth/                 the two addresses the provider sends the browser through
src/app/(console)/            the pages behind sign-in: Overview and People
src/instrumentation.ts        checks the settings when the server starts
tests/unit/                   tests that need nothing running
tests/e2e/console.spec.ts     the whole story in Chrome, against a real Keycloak
AGENTS.md                     written by `next dev`. It tells AI coding tools to read the Next.js docs in node_modules
Dockerfile                    the container image: built with Node.js, run on an image with no shell
Makefile                      every command
```

## Check your changes

```bash
make check       # lint, type-check, unit tests, package audit, build
make e2e         # the browser tests. Needs `make up` in aegis-deploy and Google Chrome
make e2e-image   # the same tests against the container image. Needs Docker on Linux
```

`make e2e` creates a new admin with the users script from aegis-deploy, then does what people do: sets a password from the invite email, signs in, invites a reader, checks the reader cannot manage people, changes access, renews a token, and signs out. It uses `example.com` addresses, the mail catcher, and passwords made up for that run. CI runs both commands on every pull request and keeps the screenshots.

## Not here yet

- Tenants. Organizations are switched on in the realm, and nothing in the console uses them yet.
- Pages for the products. Overview lists the family, and none of them is wired in.
- Removing or switching off a person from the console.
- People management on Okta or Microsoft Entra.
- Paging on People. It shows the first 500.

See [SECURITY.md](SECURITY.md) for what is enforced and what is not covered yet.
