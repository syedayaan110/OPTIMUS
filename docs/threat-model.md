# Threats and failure modes

For Chat 3.2, the hosted site, local PC launcher and optional browser extension have separate permissions. See [hosting controls](../web/README.md#cost-controls-and-operations) and [the request flow](architecture.md). The encrypted SQLite notebook belongs to the local command assistant.

| Web risk | What to check |
| --- | --- |
| Unexpected spending | Anyone can use a configured shared route. Set a provider budget. Limits in a single process can reset on restart or multiply as the site scales. Optional Redis counters coordinate requests. Deep think can use two calls. |
| Key exposure | Keep the host key in server secrets. Only public availability, provider and model labels and a configuration version belong in the status response. Personal keys pass through the app server on requests. Never paste credentials into prompts, screenshots or issues. Revoke exposed keys at the provider. |
| Shared device | Browser profiles separate local histories. People using the same profile can read stored chats and tasks. The PC launcher writes unencrypted routine data under the operating system account. Use separate profiles and accounts on shared devices. |
| Upload or screen capture | Cloud analysis sends approved passages or a reviewed screenshot and the question to the chosen model. Cover private content first. Stopping after dispatch cannot recall the request. |
| Untrusted sources and sites | Check links and quotations. The optional tab guide operates in the currently selected tab, which may be signed in. Review each target before approval. Sites can autosave text or react to clicks. Use Stop or Escape to cancel remaining steps. |
| Missed reminders | Sleep, background throttling and closing the tab can delay the web scheduler. The PC scheduler requires the launcher to be running. Use a dedicated alarm for time-critical reminders. |

**Installed previews.** The [Windows](WINDOWS_APP.md) and [Android](ANDROID_APP.md) workspaces store local chat outside the encrypted notebook. A notebook backup excludes workspace history. Choose **On device** for local generation. An approved web query still leaves the device, and a cloud model receives the submitted question and context. Use fictional details when testing on shared machines.

The following table covers the local notebook, desktop integrations and planned controls.

| Threat / failure | Boundary, expected behavior and recovery |
|---|---|
| Malicious email, page, filename or model response | Treat as data. Never call shell/eval. Model can suggest only a typed, bounded plan. Model-proposed private writes require owner preview. The separate web extension works on the tab the user selects. |
| Lost laptop, stolen DB | Authenticated encryption of state and traces, account-scoped Windows DPAPI wraps a random key. Portable mode uses an interactive passphrase. Preserve DB and wrapped key for restores. Same-account malware and unlocked RAM remain risks. |
| Prompt or log contains a credential | Minimize collection. No key in source or cloud prompt. Reject recognizable secret patterns, keep raw clipboard and page contents out of the planner, exclude credentials from logs. Arbitrary secrets cannot be identified perfectly. |
| Fake or replayed approval | Local interactive preview for exact plan, no approval from tool text. Future remote approval signed and expiring. Red is manual. |
| Duplicate write, partial failure | SQLite transaction, verify application writes before commit. Never retry an external action without checking its result. |
| Audit tampering | Encrypted authenticated records detect modified ciphertext. Local admin can delete or restore an entire database. Off-device signed checkpoints are a later hardening step. |
| Expensive or unavailable provider | Fast rules for known commands, time-limited loopback model, safe hand-off. Metered shared web chat has separate limits. |
| Rogue plugin, runaway agent, kill switch | No auto-discovered plugins, OS-supervised children for desktop tasks. Stop latches. Test cancellation on actual Windows; completed side effects may survive. |
| Ambient speech and shoulder surfing | Listening opt-in, visible status, dictated commands previewed, unsupported sensitive work is manual. Keep DB and model data on private volumes. |
| Sensor denial, OEM suspension, weak GPU | Manual text always available. Measure on device. Revert to push-to-talk, turn off listeners, use CPU int8. |
| Untrusted repos or downloads | No autonomous execution of downloaded code. Future coding module uses isolated VM and branch-only review. File scanning is defensive, uncertain results require owner review. |
