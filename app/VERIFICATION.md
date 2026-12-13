# OPTIMUS 0.3 verification record

Engineering preview · 13 December 2026. The tests below cover different components. No single number measures the whole assistant. See the [build instructions](README.md#source-and-checks), [model card](training/README.md) and [integration notes](INTEGRATION.md).

## Packages checked

The filenames below are the distributed preview names. Build scripts use shorter names. Compare the SHA-256 digest before opening a package. A matching hash identifies the exact file tested. It cannot establish publisher identity.

| Preview file | SHA-256 |
|---|---|
| OPTIMUS-0.3-Android.apk | `38621291d1626f9e1dd555e1459f21ef7f165932c15eeebdfdf8c399682746f6` |
| OPTIMUS-0.3-Windows-x64.exe | `6b5506ff2ca42bca6f46ef241c27b588420f40a046589687eefe92f2ba34ff4d` |
| OPTIMUS-0.3-Lite-x64.exe | `20ddb0b50e55414a62a5a29eaa1ea6f20aa5bc0b14465ca48b271edd6d2a829d` |

## Results

| Scope | Observation | Limitation |
|---|---|---|
| Original Python project at 3dcb410 | Design gate passed. 18 tests passed, one Windows test skipped. 20 of 20 scripted outcomes matched, including 3 planned refusals. | The scripts cover the Python project. Its Windows desktop hardware gate remains open. |
| [Intent model](training/results.json) | 7,903 of 8,853 retained test queries classified correctly. Java and JavaScript predictions agreed on every query. The majority baseline scored 58.21%. | Seven text categories. No evidence of speech accuracy or autonomous task completion. |
| [Local learning](checks/model.cjs) | Correct suggestions rose from 10/15 to 14/15 on synthetic examples after adding 15 labelled examples. | Small illustration of personalisation. Results on new users are unknown. |
| [Batches](checks/stress.cjs) | 1,000 entries across 125 batches. All 200 invalid plans were rejected. Linux median 1.54 ms, p95 2.95 ms for core logic. | Excludes the UI, storage, cryptography, network and language model. |
| [UI](checks/browser.py) | Chromium passed at 360 and 920 pixels, including local storage, restoration, tamper rejection, undo, learning, forgetting and lock behaviour. | Browser tests exercise the desktop assets outside the WebView2 host. |
| [Backups](checks/interop.sh) | Android Java on the JVM wrote an encrypted backup. Desktop JavaScript restored and edited it. Java restored the result, including Unicode content. | Manual backup transfer. No continuous sync or conflict resolution. |
| Android 12 emulator | Installed the signed APK. Checked both masked fields, created and unlocked a disposable notebook, received a local reply to “hello”, reviewed and ran `task Revise Python`. The screen showed “Saved task · Revise Python” and one open task. | x86-64 virtual device. No physical handset, speech accuracy or OEM battery test. |
| [Research](checks/sources.cjs) | Parsed sample Wikipedia and Crossref responses for “machine learning” in JavaScript and Java. | Excerpts and bibliographic leads only. No assessment of full-paper evidence or source reliability. |
| [Private gateway](checks/test_gateway.py) | 7 tests passed with local request handling and provider fixtures, including authentication, quotas and citation enforcement. | No paid API request or production deployment. |
| [Local model](checks/OfflineSmoke.cs) | Ran the C# launcher against the CPU runtime on Linux. The model returned “New Delhi” and “Python” on short prompts. Cancellation passed. It repeated itself on a study prompt. | No claim of factual reliability, Windows device speed or memory usage. |
| [Packaging](checks/packages.py) | Checked the APK signature, alignment, manifest and native classes. Inspected both x64 installers, their web assets and the full build’s model payload against build inputs. | The Windows executables are unsigned. The APK uses a temporary preview key. |

## Before commercial use

1. Run the [device checklist](README.md#device-acceptance) on a clean Windows machine and a real Android handset. Include loss of network, denied microphone permission, cold startup, upgrades, backup recovery and uninstall.
2. Test consent and data handling with independent reviewers. Treat the encrypted notebook, browser storage, local AI runtime and optional server as separate trust boundaries. Review licences and establish durable signing and update procedures.
3. Agree on a narrow customer workflow. Freeze representative prompts with expected outcomes before measuring task completion, response times, human corrections, cost and minutes saved. Use a separate evaluation set for each language and voice condition.
4. Keep the original Windows control gate open until a real device passes it. No broad desktop access, notification capture, live device sync or unattended actions are enabled by this preview.
