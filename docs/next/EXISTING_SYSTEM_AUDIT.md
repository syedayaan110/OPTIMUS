# OPTIMUS engineering audit · 13 December 2026

I started with the Python assistant at 3dcb410, the 0.3 native work at 4baf2d2, the 0.4 device record at a6eac78 and the browser preview at 1fb165c. The integration point d918ede combines the 0.4 preview with the public documentation. A complete Git bundle was verified before integration. The original 131 tracked files were inventoried and hashed. My review covered application boundaries, source and packages. I did not inspect any private user vault, run untrusted notebooks or migrate someone’s data.

## What I would keep

| Area | Evidence | Decision |
|---|---|---|
| Python commands | Rules and schema checks in optimus/router.py and actions.py, audit and atomic writes in core.py. Reopening, rollback and Undo passed. | Keep the bounded tools independent of model availability. |
| Private state | SQLite contains encrypted JSON records. store.py uses AES-GCM with bound record names, a Windows DPAPI wrapper or scrypt elsewhere. The event table stores action types and status. | Reuse the store. Verify restored copies and limit collection. It is a single-user vault. |
| Browser | demo/build.py copies an explicit set of assets. Real plan, refusal, reload, spending and learning tests passed. | Keep sample data separate. No connection to the owner’s devices. |
| Intents | Quantised classifier in web/weights.js. Java and JS agree on the held-out set. Its job is category prediction. | Preserve the split and keep personal corrections separate. |
| Native notebook | Java on Android, C# and WebView2 on Windows. An encrypted backup made a Java → JavaScript → Java round trip. | Preserve device code and wire format. No automatic migration into Python. |
| Research | Wikipedia excerpts and Crossref publication leads. The formatter handles missing results. Optional gateway tests passed on fixtures. | Keep source identifiers. Bibliographic results alone cannot verify a claim. |
| Voice and LAN | Synthetic recognition misses wake and stop commands. Prior pairing checks used loopback. Android uses an explicitly enabled foreground listener. | Physical acceptance remains open. A spoken stop cannot be the sole stop mechanism. |
| Old local generation | 0.4 bundles Qwen2.5 0.5B. Its full Android conversation timed out in an emulator. Short generation was possible in isolation. | Preserve the preview for comparison. A 4B desktop target must pass its own tests before any phone rollout. |

## Package examination

I computed these SHA-256 digests from existing files. The three 0.4 digests match the original [record](../../app/VERIFICATION.md). The APK containers passed CRC checks, contain classes.dex and have preview signing material. That check does not verify a trusted release signer. The 0.4 Android model digest matched the 0.5B build pin.

| Package | SHA-256 |
|---|---|
| `OPTIMUS-0.4-Lite-x64.exe` | `822a3c037922efaa942025bd931dfbc0e8f64eb2383c745e3a7f63cd1102b00a` |
| `OPTIMUS-0.4-Windows-x64.exe` | `89e71e2aa49d7c8ca8e03a8b91363119402ffe46e35c92822f91eb1122de9350` |
| `OPTIMUS-0.3-Android.apk` | `38621291d1626f9e1dd555e1459f21ef7f165932c15eeebdfdf8c399682746f6` |
| `OPTIMUS-0.4-Android.apk` | `24e601feb218b9c1aad919bac67c2bc2ebf2ee16b1c902326e9d37ae2db4533d` |
| `OPTIMUS-0.3-Windows-x64.exe` | `6b5506ff2ca42bca6f46ef241c27b588420f40a046589687eefe92f2ba34ff4d` |

All three EXEs had an x64 PE header and an empty embedded Authenticode certificate table. The 0.3 Smart App Control incident remains unresolved. The absence of a publisher signature is a finding, not a diagnosis. I have no Windows Defender log, target machine, trusted publisher certificate or controlled Windows install result. Do not disable protections. Check the file hash, review Windows Security protection history, scan the exact binary and verify the publisher on an isolated Windows machine. Record the protection event and build details before retesting an independently signed build. There is no stable installer release.

[Reproduced baseline](BASELINE_TEST_REPORT.md) · [Dataset review](DATASET_AUDIT.md) · [Migration](MIGRATION_PLAN.md)
