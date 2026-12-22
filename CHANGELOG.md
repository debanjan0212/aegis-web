# Changelog

## Unreleased

- Iris, Clio, Janus and Atlas are shown as part of the family. They were marked "being built" after they had shipped.
- Recent questions show their time in the reader's own time zone, not UTC.

## 0.3.0

- The approval card shows how risky the change is: a level, a score out of 100 and each reason with its points, as
  worked out by the agent service (aegis-agents 0.2.0 or newer). With an older agent service it shows the level only.
- A risk word the console does not know is shown as high.

## 0.2.0

- Ask: type a question, follow the run step by step, read the answer. The page keeps itself up to date.
- A change waits for an admin, who sees exactly what would run and approves or refuses it.
- The console's own "nothing here" page. The built-in one styled itself inline, which the content security policy refused.

## 0.1.0 (not tagged yet)

- Sign-in through Keycloak, or any OpenID Connect provider, with PKCE and no stored secret
- An encrypted session cookie, renewed in the background
- Overview: who you are, your access, and the Aegis family
- People, for admins: invite someone, resend an invite, move someone between `admin` and `read`
- Browser tests that run the whole story against a real Keycloak
- A container image: no shell, not root, read-only files, built for amd64 and arm64, published to ghcr.io with a signed build statement
