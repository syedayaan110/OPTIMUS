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

## Review protocol and residual risk

The [initial review](REVIEW_44_45.md) identified command substitution, stale undo and repeat submission. The [revised API](API_DOCUMENTATION.md) requires server-issued IDs for writes. The current owner must protect the bearer as any bearer holder can create and approve a plan. A two-minute review lifetime limits accidental reuse. This protocol is suitable only for the closed local tools. It cannot authorize payments or external side effects.

Profiles prevent accidental crossover and do not isolate hostile software running as the same user. Stop is scoped to a running service and its project. Native app instances, other processes and the public tabs have separate controls. Web requests already transmitted cannot be withdrawn. Ending the session checks access on subsequent requests. Close other tabs to remove previously rendered information. Keep backups outside the mutable home. An attacker able to replace the entire database could restore a previous valid checkpoint.

Main advanced during this review. The separate [Chat 2.0 application](https://github.com/syedayaan110/OPTIMUS/tree/3b1fc527318269b5299a46076bd6f4b3ea84e9ef/web) has unencrypted browser history and a bring-your-own-key gateway. It does not share Python sessions or vaults. The main changes to command routing and workflows need an integration review before a merge. No production deployment or private data migration was performed.

The local release check rejects tracked files matching common private-key and credential patterns or disallowed binary types. It is a limited detector. It cannot prove the absence of all sensitive data. The installed Linux wheel excludes vaults, datasets and model weights. The SBOM covers the 26 runtime dependencies. Optional models, native components and QA environments require separate inventories.
