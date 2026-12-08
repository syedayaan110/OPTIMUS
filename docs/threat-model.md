# Threats and failure modes

| Threat / failure | Boundary, expected behavior and recovery |
|---|---|
| Malicious email, page, filename or model response | Treat as data. Never call shell/eval. Model can suggest only a typed, bounded plan. Model-proposed private writes require owner preview. Browser is isolated from owner sessions. |
| Lost laptop, stolen DB | Authenticated encryption of state and traces, account-scoped Windows DPAPI wraps a random key. Portable mode uses an interactive passphrase. Preserve DB and wrapped key for restores. Same-account malware and unlocked RAM remain risks. |
| Prompt or log contains a credential | Minimize collection. No key in source or cloud prompt. Reject recognizable secret patterns, keep raw clipboard and page contents out of the planner, never persist chat text by default. Arbitrary secrets cannot be identified perfectly. |
| Fake or replayed approval | Local interactive preview for exact plan, no approval from tool text. Future remote approval signed and expiring. Red is manual. |
| Duplicate write, partial failure | SQLite transaction, verify application writes before commit. Never retry an external action without checking its result. |
| Audit tampering | Encrypted authenticated records detect modified ciphertext. Local admin can delete or restore an entire database. Off-device signed checkpoints are a later hardening step. |
| Expensive or unavailable provider | Fast rules for known commands, time-limited loopback model, safe hand-off. Remote calls disabled in MVP. No invented usage. |
| Rogue plugin, runaway agent, kill switch | No auto-discovered plugins, OS-supervised children for desktop tasks. Stop latches. Test cancellation on actual Windows; completed side effects may survive. |
| Ambient speech and shoulder surfing | Listening opt-in, visible status, dictated commands previewed, unsupported sensitive work is manual. Keep DB and model data on private volumes. |
| Sensor denial, OEM suspension, weak GPU | Manual text always available. Measure on device. Revert to push-to-talk, turn off listeners, use CPU int8. |
| Untrusted repos or downloads | No autonomous execution of downloaded code. Future coding module uses isolated VM and branch-only review. File scanning is defensive, uncertain results require owner review. |
