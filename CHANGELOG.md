# Changelog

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
