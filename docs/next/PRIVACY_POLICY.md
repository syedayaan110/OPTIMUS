# Data use in this preview

**Choose the right surface.** The [public notebook](https://optimus-ayaan.vercel.app/) is a disposable demo. The separate [Chat 2.0 deployment](https://optimus-chat.vercel.app/) on main saves conversations in browser local storage unencrypted. Its cloud setting sends the submitted context and a user-provided key through the same-origin gateway for provider inference. The local Python app uses separate encrypted project databases. No session token belongs on either public site.

The private app retains a vault-bound cipher in memory during a session. End session stops the current workspace and revokes its bearer. Close all tabs and stop the terminal process to end use. Verified decisions record tool names, event time, result status and a random ID. Review snapshots are encrypted, capped and transient. Metadata is also sensitive. Do not post activity screenshots publicly.

The public demo receives requests for static files through Vercel. The notebook runs in browser memory. Reloading starts a new example. The Feedback link opens GitHub without attaching notebook contents. Comments are public and use a GitHub account. The hosting and source-control providers may process ordinary connection information.

The private service stores encrypted entries on the owner’s computer. Data may be readable while unlocked. Audio and images selected for recognition are sent only to the owner’s local service. No continuous capture starts on page load. Use manual Stop or close the page. Microphone and camera indicators still require validation on real devices.

Web research sends the approved query to Wikipedia and Crossref. A model download contacts the model and software hosts. Neither path uses a free ChatGPT or Claude subscription. No raw private notes or public visitors’ entries were used to train this build.

[Storage controls](MEMORY_ARCHITECTURE.md) · [Report a security issue](../../SECURITY.md)
