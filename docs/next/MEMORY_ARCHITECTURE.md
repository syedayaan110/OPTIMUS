# Memory and recovery

The local assistant keeps commands and a document collection in a per-user SQLite database. The vault uses separate AES-GCM records for state, the previous command snapshot, document collection and audit events. DPAPI wraps the key on Windows. A passphrase-derived key is used in the Linux launcher. Metadata and record sizes can be visible. The service has access to plaintext while running.

| Data | Retention | Control |
|---|---|---|
| Conversation | Up to four recent exchanges in process memory, shortened to fit a conservative input budget | Unload & clear chat, Stop or shut down |
| Facts, notes, INR records, tasks and drafts | Until the private state is replaced or undone | Review commands before saving. Use undo for the last successful write. |
| Sources | Latest text, content hash, version and time. Up to 80 documents and 1.2 million characters. | Use Replace or Remove. Duplicate text and outdated version requests are rejected. Earlier versions are not a version archive. |
| Audit events | Persistent operation types, outcome, timing where available and zero metered API cost for local rules | Activity shows recent events. Raw commands and model replies are excluded. |
| Media and search | Capture buffers and results are transient. Document indexing is a separate explicit action. | Stop capture, close or reload the workspace. Downloaded exports have separate lifetimes. |

Deletion removes the active source and does not guarantee forensic erasure from storage or backups. For a backup, stop the service, copy the entire OptimusLocal directory to encrypted media and test a separate restore on the original account. Use a separate --home path for the restored test. Do not delete the original until unlock and content checks succeed. Never send a vault, session token or passphrase for support.

## Event continuity · 0.5 development

On the first new event the writer authenticates existing event identities, folds sequence numbers, UUIDs and ciphertext into a SHA-256 chain and seals its head in the same SQLite transaction. Opening checks the tail position and the service verifies the full chain at start. History reads also check the full chain. An incomplete key record fails closed. Keep an offline backup before opening an existing database. Old clients cannot maintain the new checkpoint. Roll back using a separate copy, never by downgrading an active vault.

This detects changes relative to the stored checkpoint. The first scan cannot reconstruct missing historical rows. Replacing the entire database with an older valid copy, removing all continuity metadata or compromising the unlocked process remains a risk. No external transparency server exists. History verification scales with history length. Use a separate test directory during this preview.
