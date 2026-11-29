# aegis-web

The Aegis screen and voice: everything a person sees and hears during an incident.

> **Status: not started.** This repository holds the name for a planned piece of [Aegis](https://github.com/debanjan0212/aegis-war-room).
> Nothing runs from here yet. Today this code lives in `web/` (React, Vite, Tailwind), `aegis/voices.py` and `voices/` in aegis-war-room.

Part of the Aegis family: [aegis-war-room](https://github.com/debanjan0212/aegis-war-room) (the orchestrator, and the family's front door) ·
[aegis-infra](https://github.com/debanjan0212/aegis-infra) · [aegis-deploy](https://github.com/debanjan0212/aegis-deploy) ·
[aegis-pipelines](https://github.com/debanjan0212/aegis-pipelines). How they fit together:
[debanjan0212.github.io](https://debanjan0212.github.io/architecture/).

## When it starts

| | |
|---|---|
| **Phase** | 1 of the [roadmap](https://github.com/debanjan0212/aegis-war-room/blob/main/docs/ROADMAP.md) |
| **Added when** | A second front end appears (a Slack or Teams app), or someone works on the screen full time. |
| **Needs first** | Version 1 of the orchestrator's API with its `openapi.yaml`; sign-in working; one web address for the screen and the API. |
| **Publishes** | An image: the screen, served as static files by a web server that does not run as root. |

A repository is added only when its trigger is met: each one costs something to run, to secure and to explain.

## What will live here

```text
aegis-web/
├── src/
│   ├── api/              client generated from openapi.yaml, never written by hand
│   ├── components/       Stations, StripBay, Desk, Security
│   ├── voice/            speaking, listening, turning speech into commands
│   └── stations.ts       built from the agent registry, not typed in
├── voices/               stock voices
├── e2e/                  browser tests that play a whole incident
├── nginx.conf            security headers and the content security policy
└── Dockerfile
```

## Done when

The orchestrator no longer serves the screen, and the screen is released and rolled back on its own.

## Read more

- The design, step by step: [BLUEPRINT §2.2](https://github.com/debanjan0212/aegis-war-room/blob/main/docs/BLUEPRINT.md#22-aegis-web-the-screen-and-the-voice)
- Where it fits and when: [ROADMAP](https://github.com/debanjan0212/aegis-war-room/blob/main/docs/ROADMAP.md)
- The order the repositories are built in: [BLUEPRINT §3.1](https://github.com/debanjan0212/aegis-war-room/blob/main/docs/BLUEPRINT.md#31-the-order-to-build-in)
