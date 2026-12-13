# Security review · development build

| Boundary | Current controls | Remaining checks |
|---|---|---|
| Public browser | Static allowlist, same-origin scripts, no remote action endpoint, session-only sample entries | Review hosting access logs, external navigation and future changes |
| Local API | Exact host and browser origin, fresh bearer token, no browser persistence, body and rate limits, no access logs | Host malware, browser extensions, local users and crash dumps remain outside the protection boundary |
| Local files | User-selected sources, regular-file checks, document size limits, encrypted records and version checks | Extraction is not an OS sandbox. Only import reviewed files. |
| Models | Pinned default download digests, local subprocess with transient API key, one slot, no tool authority | Independently validate release provenance, software dependencies and driver versions. Protect runtime binaries against local replacement. |
| Research | Exact query confirmation, two fixed HTTPS origins, response limits, no redirects, exact-quote filtering | Source truth, sophisticated injection and semantic contradictions still require review |
| Stop | Manual Stop remains available while rate limited. Recognised screen and speech text cannot auto-run. | In-flight network requests may finish. Stop cannot revoke an exported file or an earlier request. Other sessions can take time to stop. |
| Native builds | Backup interoperability passed and signatures were inspected for presence | No independent native security audit, trusted publisher signing, real-device permission test or production clearance |

No remote desktop control, arbitrary shell, automatic email sending, high-impact financial command or autonomous self-update is exposed by the new service. Keep high-impact actions in the official application. See the [original threat model](../threat-model.md) for the separate controller.
