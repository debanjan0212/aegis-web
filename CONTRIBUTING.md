# Contributing

1. Start a branch from `main`: `feature/<name>` for new work, `fix/<name>` for a fix.
2. Run `make check` before every push. Run `make e2e` when you touched sign-in, the session or People.
3. Open a pull request into `main`. Nobody pushes straight to `main`.
4. `ci` and `security` must be green before the merge.

Rules for a change here:

- No password, token, session key or real email address in any file. Tests use `example.com` addresses and values made at run time.
- Every page and every server action asks who is signed in for itself. Do not rely on `src/proxy.ts` or on a hidden button.
- Anything that talks to Keycloak's admin API goes in `src/lib/keycloak-admin.ts`, so there is one file to replace for another provider.
- No inline `style` attributes and no inline scripts. The security policy blocks them.
- A new rule about access comes with a step in `tests/e2e/console.spec.ts` that proves it in the browser.
- New packages need a reason in the pull request. Versions are exact, and the lock file is committed.
- A change that should reach a cluster raises `version` in `package.json`. The image for a version is published once and never replaced.
