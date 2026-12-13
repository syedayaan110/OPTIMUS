# Private API

Run `python -m backend --open` in an interactive terminal. One foreground service binds IPv4 loopback only, normally on port 8731. Unlock with its per-launch bearer token. It is separate from the vault passphrase. The frontend keeps it in page memory. Do not put a token on a command line, in a URL, in issue text or in screenshots.

| Method and path | Behaviour |
|---|---|
| GET /health | Minimal startup status. No owner data. |
| GET /machine | Protected model file presence, runtime status, resources and last generation timings. Presence does not prove integrity. The digest is checked on load. |
| POST /command | JSON fields text and preview, default true. Only the existing private command registry is available. Use preview false for a confirmed write. |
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
