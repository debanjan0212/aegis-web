# Changelog

## 0.1.0 (not tagged yet)

- Sign-in through Keycloak, or any OpenID Connect provider, with PKCE and no stored secret
- An encrypted session cookie, renewed in the background
- Overview: who you are, your access, and the Aegis family
- People, for admins: invite someone, resend an invite, move someone between `admin` and `read`
- Browser tests that run the whole story against a real Keycloak
- A container image: no shell, not root, read-only files, built for amd64 and arm64, published to ghcr.io with a signed build statement
