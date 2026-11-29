# Security

## Report a problem

Use "Report a vulnerability" on this repository's Security tab. That opens a private report that only the maintainer can see. Please do not open a public issue for a security problem.

## What is enforced

Sign-in:

- The console holds no password and no client secret. Sign-in is OpenID Connect with the authorization code flow and PKCE. State and nonce are checked on the way back.
- The provider's address must use https. Plain http is accepted on localhost only, and the server checks this when it starts.
- After sign-in the console sends people only to a path inside itself. An address on another site in the link is ignored.
- Signing out ends the session in the console and at the provider.

The session:

- It lives in a cookie encrypted with AES-256-GCM. The cookie is hidden from scripts, is not sent from other sites, and is marked secure when the console is on https.
- The key comes from `SESSION_SECRET`. Without a key of 32 characters or more the console serves no pages.
- A cookie that was not sealed with that key, or has expired, gets nobody in.

People management:

- Every page and every action checks who is asking. A hidden button is not the rule: the browser tests send an admin's request with a reader's session and check that nobody is created.
- The console has no admin account. It calls Keycloak with the signed-in admin's own token, so Keycloak makes the final decision and records who did what.
- New people choose their own password through an emailed link. The console never sees or sets a password.

Every response:

- A content security policy with a new nonce for each response. Scripts and styles must come from the console and carry that nonce where they are inline, and no other site may show the console in a frame.
- `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers, and no header that names the framework.
- Fonts are served by the console. A page makes no request to any other site.

The container image:

- It runs on a base image that holds Node.js and nothing else: no shell and no package manager. The user is not root.
- It needs no writable files. CI runs the browser tests against it with a read-only file system.
- Only the files the build needs are handed to Docker, so `.env.local` cannot end up in an image.
- Both base images are pinned to an exact build, and packages are installed without their install scripts.
- CI fails on any known vulnerability in the image that has a fix.
- A version is published once and never replaced. Each published image carries a signed statement of the workflow and commit that built it. Check one with `gh attestation verify oci://ghcr.io/debanjan0212/aegis-web:<version> --repo debanjan0212/aegis-web`.

In the repository:

- `.env.local`, which holds the session key, is ignored by Git.
- Packages are installed from `package-lock.json` only, and CI checks each one against the signature its publisher gave the registry.
- Every GitHub Action and shared workflow is pinned to a full commit.

On every pull request, `ci` runs the browser tests against a real Keycloak and `security` runs the shared checks from `aegis-pipelines`: zizmor, gitleaks over the full history, Trivy and CodeQL.

## What is not covered yet

- A change of group takes up to five minutes to arrive, because access travels in a token that lives that long. Someone moved from `admin` to `read` can still manage people until then. To cut that short, end their sessions in Keycloak's admin screen.
- The session cookie holds the person's tokens. They are encrypted, and anyone who has `SESSION_SECRET` can read them. Changing the key signs everyone out. There is no rotation with two keys yet.
- Nothing limits how often one person can press Send invite. Keycloak's own limits are the only brake.
- In development mode (`make dev`) the policy allows inline styles and `eval`, because the Next.js development tools need them. The built console does not.
- The console has only been reached over plain http on localhost. Serving it on https under a real address is not set up yet, and the `Strict-Transport-Security` header is left to whatever serves https in front of it.
- The arm64 image is built in CI and never started there. The tests run the amd64 one.
- Branch protection on `main` is set in the repository settings by the owner, not from code.
