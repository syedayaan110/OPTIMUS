# Engineering review before the 44–45 changes

**13 December 2026 · baseline 1dc5086 · 0.5 development only**

The [original audit](EXISTING_SYSTEM_AUDIT.md) covers the native releases, source pins, data and model checks. This follow-up reconciles the updated master document (parts 1–40), the advanced requirements (44) and the engineering directive (45). No requirements have been invented for gaps in numbering. Safety, consent and platform support take precedence over coverage. A milestone remains open until its own checks pass.

## Repository inspection

I compared the local index with the GitHub PR 4 head, fast-forwarded to the same tree (22482df), verified a separate full Git bundle and hashed all 192 tracked files. I reviewed the existing implementation, tests, configuration and packaging against the earlier inventory. This was a risk-based review, not a formal security audit or proof that every line is correct. No release tags or published GitHub releases were listed. The earlier binaries are separate previews. On Linux x64, Python 3.14.10 ran the baseline suite with 34 passes, one Windows-only skip and 20 passing command subtests. Starlette warned about the httpx test adapter.

| Surface reviewed | Evidence and issue | Decision |
|---|---|---|
| optimus, desktop and scripts | Rules cover 14 bounded operations. Transactions, undo and CLI model confirmation work. The Windows tray has separate file and hotkey controls. | Keep the CLI. Reuse its step interpreter. Do not promote the tray to a background service before field tests. |
| backend and UI | The browser remembers preview text. An authenticated client can still post preview=false with unrelated text. Another client can change the target of undo. A lost reply can lead to duplicate spending. | Bind approvals to an exact proposed state, vault revision and originating process. Return a durable receipt for reconciliation. |
| Owner and store | Vault contents and events use authenticated encryption. Each request opens SQLite and on Linux repeats scrypt. Separately encrypted records alone cannot prove ordering. No explicit bearer revocation. A missing key row could lead to a replacement empty state. | Reject incomplete vaults. Add revocation, cancellation checks and continuity verification. Measure end-to-end command time before changing key lifetime. |
| Engine, research and capture | Hash-checked CPU runtime, optional CUDA flag, selected passages, reviewed OCR and dictation. Network and media are consented per action. The same default home is used across projects. | Isolate encrypted project homes and restrict network and media at launch. Keep generated text away from execution. |
| app/android, windows, web, gateway and training | Native and Python data formats, model prompts and paired-device semantics differ. Android generation timed out and wake tests missed stops. C# and Java tests do not establish device compatibility. | Keep the previews separate. Require physical Windows and Android evidence, trusted signing, upgrade, rollback and loss-of-link tests. |
| ml, model manifests and dependencies | [Dataset audit](DATASET_AUDIT.md) covers 19 inputs. [Model card](MODEL_DOCUMENTATION.md) identifies the pinned GGUF. The development environment passed dependency resolution for 43 installed packages. cryptography 50.0.2 had a newer major outside the current constraint. PyArrow belongs to training, Playwright to QA and Vosk to optional speech. | Keep these out of the base distribution. Pin a tested Linux dependency set. Assess advisories separately. An available update alone does not establish a vulnerability. |
| demo, CI, guides and issue intake | Vercel serves an allowlist of static files. The main CI workflow checks only three Python 3.11 suites on main. No PR template, 3.14 release check or independently verified native distribution. | Preserve the public boundary. Add repeatable 3.14 checks, review evidence and package verification. Never give a public page the owner token. |

## Decisions and acceptance order

1. **Integrity first.** From a disposable vault, verify unchanged CLI commands and reject missing metadata, altered receipts and stale state. A failed transaction must leave an expense and its paired task unchanged. Preserve original directories for rollback. Do not open an upgraded test vault with a legacy writer.
2. **Review and isolation.** Keep a modular Python process per active workspace. Preview a plan, cancel it, change a record elsewhere, repeat an accepted request after a lost reply, stop, restart and revoke. Each case must yield one verified write or none. Reject unsupported actions and refuse unauthorized web and media requests before access. Session credentials and private command text stay out of logs.
3. **Usability.** Show the selected workspace, ordered steps, actions, outcome, privacy controls and active restrictions. Exercise a narrow phone viewport and desktop browser, keyboard focus, stop, cancellation, logout, capture and the independent public preview.
4. **Reproducibility.** Run the command suite, API, corruption, regression and browser tests. Measure fresh local latency without a model or external service. Build a Python 3.14 package twice, compare hashes, install into an empty environment and exercise the installed application outside the checkout. Keep native release gates independent.
5. **Remaining work.** The [requirements register](REQUIREMENTS.md) maps the other capabilities to tests and security boundaries. Hardware acceptance in [the field plan](FIELD_TRIAL.md) gates the next milestone. No untrusted plugin code, telemetry, automatic cloud fallback, device control or production promotion follows from a local pass.

## Compatibility decisions

The request for universal execution is limited by the closed registry and human approval. A random handle binds a review to a specific preview. Possession of the owner token still confers authority to request and confirm GREEN actions. This cannot prove who clicked a button. A separate OS-backed challenge is needed before higher-risk integrations. API clients that used one-call execution must adopt review first. The interactive CLI keeps its existing local policy. Platform-specific components keep their existing runtime until tested on their target. The public demo remains a static sandbox with no account data. Authenticated public inference, if built, needs a separate tenant service and budget.

## Subsequent main-branch check

Main advanced from b972b2a to 3b1fc52 during this increment. I inspected the 19 changed paths, including the Node chat gateway, local Ollama launcher, browser persistence, CLI routing and CI configuration. The live Chat HTML matched the new main revision. This independent work was preserved. The private branch still targets the notebook preview. Reconcile the two router changes, launchers, workflow files and READMEs in a dedicated integration review. Do not overwrite the new main tree with this branch.
