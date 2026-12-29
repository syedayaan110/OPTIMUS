# Development notes

## 0.5 engineering branch · 13 December 2026

### Local preview 0.5.0.dev1

- The owner API requires a preview ID for every command that changes private state. Replace one-call clients with the [review protocol](API_DOCUMENTATION.md). Resubmitting an accepted ID returns its decision without duplicating spending.
- Project vaults separate personal, academic, development and research work. Launch switches restrict media and online queries. The session can be revoked. Light mode and reduced motion are available.
- The event log now seals a local continuity checkpoint. Back up before changing writers. Read [migration limits](MEMORY_ARCHITECTURE.md).
- Added a declarative [workflow contract](WORKFLOWS.md), a Linux development wheel, dependency inventory, reproducible build checks and [engineering register](REQUIREMENTS.md). Native distribution remains gated.

### Earlier work on this branch

- Replayed the portable checks, held-out intent evaluation, Android backup exchange and wake decision fixture.
- Added a private Python service and browser workspace with verified Qwen3-4B loading, response budgets and manual interruption.
- Indexed local documents with editable versions and approved online lookups. Added exact quote filtering, DOCX export and browser print support.
- Added review-only speech and image input and a desktop wake phrase. Hardware verification and production releases are still pending.

## 0.4 public preview

The [public browser notebook](https://optimus-ayaan.vercel.app/) demonstrates a subset of the command and intent engine. The native experiments remain in [draft review](https://github.com/syedayaan110/OPTIMUS/pull/1).
