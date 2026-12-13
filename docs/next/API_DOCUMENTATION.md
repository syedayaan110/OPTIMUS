# Private API

Run `python -m backend --open` in an interactive terminal. One foreground service binds IPv4 loopback only, normally on port 8731. Unlock with its per-launch bearer token. It is separate from the vault passphrase. The frontend keeps it in page memory. Do not put a token on a command line, in a URL, in issue text or in screenshots.

| Method and path | Behaviour |
|---|---|
| GET /health | Minimal startup status. No owner data. |
| GET /machine | Protected model file presence, runtime status, resources and last generation timings. Presence does not prove integrity. The digest is checked on load. |
| GET /workspace | Active project and effective web, capture and stop settings. |
| POST /command | Submit text for review. Read-only commands return their answer immediately. A write returns ordered steps, proposed result and a random plan_id. Passing preview false is rejected. |
| POST /approve | Only plan_id is accepted. Rechecks the encrypted revision, writes the reviewed snapshot and verifies both state and receipt before returning. |
| POST /cancel | Discard an outstanding review by plan_id. A cancelled plan cannot be executed. |
| POST /receipt | Fetch the decision for one plan_id, including after restart. Unknown IDs return 404. |
| POST /revoke | Stop work and revoke all tabs using this process. Restart the service and unlock with a new token before resuming. |
| POST /answer | text and mode (fast, standard or thinking). Stream of newline-delimited JSON containing text, done or error. Responses are advisory. |
| POST /research | text, optional source name, optional synthesize, optional online and consent. Online requires consent equal to the exact query. |
| GET /sources | Names, revisions, digests and update times. |
| POST /sources | name, body and version (0 for creation). A replacement requires the current version. |
| POST /forget | Exact digest, version and explicit true confirmation. No undo for removing a source. |
| POST /perceive | Base64 payload and kind voice or image. Accepts short PCM16 mono 16 kHz or a bounded PNG/JPEG. Only returns text for review. |
| POST /report.docx | name and body. Downloads a plain local document. |
| GET /activity | Last 20 metadata events and stop state. |
| POST /unload | Empty object. Clears chat context and closes model. |
| POST /stop, /resume | Empty object. Stop cancels local generation and latches subsequent work. Resume is a separate explicit operation. |

Except for static files and health, requests require Authorization with a Bearer token. The owner API rejects cross-origin browser requests, unknown hostnames, query strings, chunked bodies and oversized posts. The standard limit is 90 requests per minute. Stop remains accessible to an authenticated client at that limit. This service must stay off the public internet.

## Moving to reviewed commands

A command such as `{"text":"task Revise Python && expense 45 tea"}` returns the ordered operations, including the fields and proposed effects. Display these before asking for a decision. A read has no approval handle. Submit the returned ID as the sole field of a JSON object to approve or cancel. Do not automatically approve generated text. An HTTP 200 can represent an earlier decision or a stale plan. Check `ok`, `receipt.status` and `replayed`. Only a verified receipt establishes that the transaction committed. A replay is never a new expense.

There are at most 12 encrypted reviews and 8 MiB of sealed proposals per process. Handles expire after 120 seconds or earlier under memory pressure, Stop or restart. Undo is also bound to the current vault revision. A state change requires a new review. After a lost reply use the last receipt control or query by ID, then inspect activity and the notebook if uncertain. A missing receipt alone does not prove that a concurrent request has finished. Do not submit a replacement command blindly. The browser retains its last handle until reload. History stores metadata only.

## Project boundaries

From the extracted root use `python -m backend --workspace academic --offline --no-capture --open`. Choose personal, academic, research or development. Close the first process before switching. The default personal vault stays at the selected home. The other three use workspaces under that home with independent encrypted databases, undo records, stop files, sources, tokens and activity. The two switches apply to this launch. Without them web lookup still requires exact-query consent and the browser controls media. Offline disables the research providers. Download scripts and opening a citation are separate user actions.

This is one OS account. Workspaces limit accidental mixing. Someone with the account, unlocked memory or direct local file access is outside this boundary. Review the profile banner before importing data. The public demonstration has no route to any vault.

For the authenticated `GET /tools` schema and `POST /workflow` review endpoint, see the [versioned workflow contract](WORKFLOWS.md). Neither endpoint can register executable code.
