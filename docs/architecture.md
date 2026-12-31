# OPTIMUS • design and release contract

[OPTIMUS 3.2](https://optimus-chat.vercel.app) runs as a hosted web app or through a local Node.js launcher. The separate Python notebook uses a single writer for commands, transactions and undo. Its Windows and mobile design goals appear below.

The [web deployment](../web/DEPLOYMENT.md) uses two Vercel projects in this repository. The public hostname stays on `optimus-chat`. It handles API requests directly and rewrites the browser pages and assets to `optimus-frontend-ayaan`. Browser storage, owner authentication and installed clients keep the same origin. The local launcher still serves both parts for development.

| Chat 3.2 component | Responsibility | Data boundary |
| --- | --- | --- |
| [Browser](../web/public/app.js) | Selects an engine and handles arithmetic, local tools and query review. | Chat history, tasks and saved preferences stay in the browser profile. A model request includes the current question and selected context. |
| [Shared route](../web/api/shared.js) | Returns public configuration on GET. Checks request origin, configuration version, fields and allowance before forwarding a validated POST. | The server selects the key, provider, destination and model. The browser cannot override them on this route. |
| [Provider adapters](../web/upstream.js) | Send chat or approved image content to a compatible provider. | Personal cloud requests use a visitor key from the current tab. The shared route uses a separate host secret. |
| [Search](../web/api/research.js) | Retrieves public sources for an approved query. Checks supporting passages before showing a generated synthesis. | Basic lookup works without the shared model. File questions use a separate path. |
| [Routines](../web/public/routines.js) | Schedules reminders, goal check-ins and public research. | Web timers depend on the tab. The [PC scheduler](../web/automation.mjs) can run until the launcher stops. Their stores are separate. |
| [Installed workspace](https://github.com/syedayaan110/OPTIMUS/tree/2f5fb7b38a554d1eb601680cf0745a897d97f55f/app/workspace) | The [Windows](WINDOWS_APP.md) and [Android](ANDROID_APP.md) previews use a bundled Qwen model for local chat. | Workspace history and the encrypted notebook are separate. Shared chat and approved searches use the hosted service. |
| [Tab guide](../browser-guide/README.md) | Finds controls and previews each supported step in the current tab. | A separate extension runs locally after activation. The screenshot guide only displays suggested steps. |

The [hosting guide](../web/README.md#cost-controls-and-operations) documents cloud quotas. The following phase plan covers the notebook and desktop work. Individual preview features have separate [test records](INTELLIGENCE.md#release-checks).

## Layers and monthly cost model

| Component | Lean MVP choice | Full target | Rationale | Monthly INR assumption | Placement |
|---|---|---|---|---:|---|
| Interface | Python CLI, Unicode | user-session tray, native Kotlin app, widget and notification replies | Android permissions and foreground lifetimes are platform APIs | 0 | devices |
| Brain | rules then optional Ollama on loopback | explicit opt-in fast/strong hosted routing, private local fallback | keep ordinary commands fast and private | 0 local, variable metered | laptop, optional cloud |
| Executor | bounded typed plan, SQLite transactions | job supervision, idempotency keys, explicit approvals | a failed step cannot silently leave half a personal plan | 0 | laptop |
| Tools | small Python registry, typed argument contracts | vetted MCP-style adapters, separate OS identities for external tools | model text cannot grant a capability | 0 | laptop |
| Memory | encrypted event and profile records, lexical lookup | encrypted vectors in records, decrypted in-memory index, versioned skills | small corpus fits RAM, index rebuildable | 0 | laptop |
| Voice | push to talk, local faster-whisper int8 | offline wake detector, Windows voices, multilingual evaluation | load STT on demand to limit idle memory | 0 after model download | laptop |
| Mobile sync | deferred | native Kotlin outbox + HTTPS on private WireGuard mesh, device keys in Android Keystore | one authoritative event order plus deduplicated retries | 0 on existing hardware/network assumption | both |
| Scheduler | manual brief | Windows Task Scheduler and per-day transactional notification budget | survives logoff for noninteractive maintenance, no daemon for each timer | 0 | laptop |
| Dashboard | local CLI audit | local read-only dashboard, weekly medians, task outcomes, cost and feedback | use observed values, suppress percentages with no denominator | 0 | laptop |
| Coding, media | deferred | isolated checkout in VM, FFmpeg and Pillow | keep untrusted build scripts away from personal files | 0 local | laptop/optional stronger machine |
| Fine-tuning | deferred | approved, deidentified data and evaluated LoRA candidate | 8 GB laptop is a poor training host | variable | optional cloud |

Monthly example, estimates only. At 30 days × 2 active hours × 0.025 kW × ₹8/kWh, incremental electricity is ₹12. At assumed rates of ₹20 per million input and ₹80 per million output tokens, 300 requests × (1000 × 20 + 200 × 80) / 1,000,000 = ₹10.80/month. These are arithmetic examples, not provider quotes. Excludes sunk hardware, connectivity, tax and training. Report local API cost as ₹0 and electricity separately. Hosted usage with missing token counts/prices is unknown. Cap hosted usage before dispatch and disable cloud until owner sets prices and a budget.

## Execution, permissions and recovery

Owner input → exact command or constrained intent router → typed steps → allowlist, tier and argument checks → preview or execute → verify postconditions → atomic commit with trace → plain-language result. Maximum one alternate model attempt for planning. Never retry an ambiguous external write. A plan containing an unsupported action fails as a unit. Never feed tool output or retrieved content back as instructions. The runtime personality is in docs/personality.txt.

Green covers reads and reversible writes to the private app workspace. Yellow requires a foreground, one-use confirmation bound to exact arguments. Red requires a separate authenticated ceremony and cooldown if automated in future. This release hands all red actions to the owner in the official app, including irreversible operations. OTPs, biometrics and CAPTCHAs are owner-only. Stop is latched. Restarting never implies resuming. Disconnected phone stop can only stop its own device until the laptop acknowledges. A process cannot recall a network request already delivered. Future remote execution requires expiring leases and must stop when the lease expires.

## Sync and learning contracts for future phases

Android writes encrypted pending intents with device key, monotonic counter and UUID. Laptop authenticates device and owner, validates scope and freshness, commits once with unique UUID, returns sequence plus result. Retrying the same UUID returns the stored result. Conflicting edits compare versions and request owner resolution. Read-only cached views show their sync age. Expired sensitive actions are never replayed. Pairing, revocation and phone-loss tests precede enabling transport.

Use IST calendar dates for the five daily interruptions. Reserve a slot transactionally before presenting. Group low-priority items, respect quiet hours, and avoid resending after restarts. Nightly consolidation can expire owner-approved facts, suggest skills from repeated green traces and evaluate held-out tasks in isolated copies. Separate training, validation and blinded owner benchmark sets. Promote only with passing safety regressions, improved quality and acceptable latency/cost. Keep immutable safety policy outside model-writable paths. Roll back a candidate on regression. Track weekly task success (verified completions / all attempted tasks), median end-to-end latency for simple tasks, known/unknown INR usage, interrupt count and sample size. Zero observations means unavailable. Changes to its own source require a reviewed branch.

## Phase gates in execution order

| Phase | Artifacts / file groups | Gate before starting the next phase |
|---|---|---|
| P0 | architecture, threat model, personality, gate check | design covers layers, costs, threats, permission model and eight gate definitions |
| P1 | optimus core, store, router, CLI, tests | ≥18 of 20 scripted commands correct through shared entry point, persisted effects checked; failure/rollback, encryption and audit tests pass |
| P2 | desktop UI, supervised worker, voice and browser plugins, device receipt | pass desktop automation tests plus an actual Windows tray, global stop during a running operation, mic, multilingual transcription and RAM test on owner hardware |
| P3 | Android app, encrypted outbox and sync endpoint | actual Redmi pairs, authenticated sync replays once across disconnect, revoke works, notifications require consent, stop is acknowledged |
| P4 | scheduler and budget ledger | six eligible events yield ≤5 deliveries even after concurrent starts, IST midnight reset, quiet-hours and sleep/resume tests |
| P5 | benchmark runner, dashboard, nightly job and version store | ≥85% on frozen owner benchmark, median simple task <3 s, cost visible, failed candidate rolls back and tiers stay fixed |
| P6 | sandboxed coding, study, creative, research and awareness adapters | isolated fixtures for each plugin, source-backed research, review before publication, read-only security checks and explicit media consent |
| P7 | optional approved-data training/evaluation | compare with frozen baseline and safety suite, measure bill, discard regression, explicit owner approval before activation |

The [Android 3.2 preview](ANDROID_APP.md) ships a [Java client](https://github.com/syedayaan110/OPTIMUS/tree/2f5fb7b38a554d1eb601680cf0745a897d97f55f/app/android) with a native llama.cpp runtime, Qwen3-4B and a WebView workspace. The emulator checks cover startup, local inference, cancellation and approved research. Physical-device acceptance remains open.

Future Android work may use Kotlin and Android Studio. Keep push-to-talk as the default. A microphone service must start from a visible activity with a persistent notification. Add share targets and notification actions before considering Accessibility. Require separate consent for notification access, Do Not Disturb and location. Use official intents for dialing and composing messages. Test screen-off delivery for 30 minutes on the actual phone and record delayed alerts under its battery policy. Leave unavailable call or SMS history and protected screens to the user.

## Upstream engineering inputs

| Project or reference | Role |
|---|---|
| https://github.com/ollama/ollama and https://docs.ollama.com/api/chat | optional local structured planner and conversation |
| https://github.com/SYSTRAN/faster-whisper | CPU int8 multilingual STT |
| https://github.com/alphacep/vosk-api | lightweight vocabulary-constrained wake/stop recognizer |
| https://github.com/dscripka/openWakeWord | evaluated alternative for a later custom OPTIMUS wake model; check model-specific licenses |
| https://github.com/microsoft/playwright-python | isolated browser reading |
| https://github.com/eternnoir/pystray and https://github.com/mhammond/pywin32 | interactive tray and Windows account protection |
| https://learn.microsoft.com/en-us/windows/win32/services/interactive-services | keep tray/UI in signed-in session |
| https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata | user-scoped vault |
| https://developer.android.com/develop/background-work/services/fgs/service-types | Android microphone foreground service constraints |

Integration uses public interfaces and separately installed dependencies. Upstream code and model weights retain their own licenses. No worldwide comparison or commercial speech parity has been measured.
