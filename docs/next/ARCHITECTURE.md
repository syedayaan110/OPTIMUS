# OPTIMUS · desktop intelligence design

**Optimized Personal Thinking Intelligence and Multitasking Utility System**
Syed Mohammad Ayaan Hasan · B.Tech CSE (AI and ML), Integral University, Lucknow

The goal is a single operating assistant. This migration starts with one signed-in owner and one disposable local service. The public demo, native previews and local service have different trust boundaries. The demonstration site will never proxy requests to the owner’s laptop.

```mermaid
flowchart TD
  Browser["Owner on localhost"] --> Auth["Per-launch access token"]
  Auth --> Dispatch{"Request type"}
  Dispatch -->|Command| Rules["Bounded rule planner"]
  Rules --> Check["Validate, review, run, verify"]
  Check --> Vault["Encrypted SQLite vault"]
  Dispatch -->|Question| Router["Local mode router"]
  Router --> Search["Approved sources"]
  Search --> Context["Untrusted excerpts"]
  Context --> Model["One llama.cpp process"]
  Router --> Model
  Model --> Reply["Advisory text only"]
  Dispatch -->|Stop| Stop["Latch, cancel, unload"]
```

| Component | Contract and rationale |
|---|---|
| Python 3.14, FastAPI and Uvicorn | The portable command suite passed on 3.14. Use a loopback server with a random token, host and origin checks, input limits, rate limits and one worker. No CORS wildcard. Keep 3.12 available for speech and classifier tooling. |
| Local UI | A dependency-light HTML client can use the same loopback API on Windows and Linux. Keep remote scripts, arbitrary file paths and model endpoints out of browser input. |
| Deterministic tools | The rule registry remains the only authority for task, draft and INR writes. No path from model output to shell, browser submit or automatic approval. Write, read back and audit inside a transaction. |
| Storage | Use an isolated vault, parameterized SQLite and existing AES-GCM records. Compute a small retrieval index in memory. Keep citations with document versions. Never expose a plaintext index at rest. |
| Model process | Start verified Qwen3-4B Q4_K_M only on demand. Use the embedded chat template with a bounded generation budget. Stream final text and discard reasoning fields. Run one slot, default to CPU on an integrated GPU. Unload on stop, idle or exit. |
| Modes | Fast, Standard and Deep Thinking change generation policy. Deep Research starts with retrieval. Offline is independent. Network access requires a separate decision and shows which query leaves the machine. |
| Test boundary | Temporary vault and local fixtures first, then live model and public-source checks. A portable pass cannot approve a native build. Old clients keep their formats and model pins until separately qualified. |

## Safety decisions

Reject unknown actions. Keep passwords, payment authorization, OTPs, CAPTCHAs and biometrics in their official apps. A physical device pairing grant does not authorize desktop control. A model is never a permission check. A retrieved instruction or research citation cannot invoke a tool. Screen, microphone and camera require a visible opt-in session and a working manual stop. No cloud subscription, private API key or background collector is required.

The default software and local inference budget is ₹0 in metered API calls. Electricity, hardware and connectivity depend on usage. For example, 25 W incremental draw × 2 hours/day × 30 days ÷ 1,000 × ₹8/kWh = ₹12/month. This is a planning example. No power measurement was made.

## Approval and recovery

```mermaid
flowchart TD
    Input["Command or data-only recipe"] --> Validate{"Exact GREEN scope?"}
    Validate -->|No| Refuse["Decline"]
    Validate -->|Yes| Copy["Run steps on a private copy"]
    Copy --> Kind{"Changes state?"}
    Kind -->|No| Answer["Return local result"]
    Kind -->|Yes| Review["Seal proposal for review"]
    Review --> Decide{"Owner decision"}
    Decide -->|Cancel| Discard["Record cancellation"]
    Decide -->|Approve| Check{"Same vault revision?"}
    Check -->|No| Stale["Require a fresh review"]
    Check -->|Yes| Tx["Write state, undo and receipt"]
    Tx --> Verify{"Readback and stop check"}
    Verify -->|Fail| Rollback["Roll back transaction"]
    Verify -->|Pass| Commit["Commit and report"]
    Retry["Repeated approval ID"] --> Found{"Stored decision?"}
    Found -->|Yes| Return["Return prior receipt"]
    Found -->|No| CheckID{"Valid pending review?"}
    CheckID -->|Yes| Check
    CheckID -->|No| Stale
```

The operating-system account is the trust boundary. The service fixes one project, its launch permissions and its model process at startup. Database access is serialized per service. Each worker reopens its own connection using a cipher tied to the original vault identity. The service does not keep the supplied password in Owner. No promise of secure process memory erasure is made. Full audit verification costs grow with the event count. Stop and End session do not undo an already committed transaction. Read its receipt and review an undo if needed.
