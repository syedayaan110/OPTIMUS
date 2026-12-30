# OPTIMUS · Android and Windows 3.2.1 previews

[Windows installers and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v3.2.1-preview1) · [Try the notebook online](https://optimus-chat.vercel.app/) · [Review it on GitHub](https://github.com/syedayaan110/OPTIMUS/issues/2) · [Read the test results](VERIFICATION.md)

The packaged client supports its bundled model and personal keys. Check [shared availability](https://optimus-chat.vercel.app/api/shared) before choosing a hosted model. The optional NVIDIA Free integration requires a consent dialog available only in the [web app](https://optimus-chat.vercel.app/).

Choose **Open workspace** for the packaged 3.2 interface. It uses the bundled model, an optional shared server or a personal provider key. The workspace assets in `app/workspace` are adapted from the [3.2 web client](https://github.com/syedayaan110/OPTIMUS/tree/18e05a8cc80320771690a28c017a16e8e2c99949/web/public). They load from the installation, including offline. The native bridge handles model requests, cancellation and file exports chosen by the user. The private notebook is separate. See the [Android migration guide](android/RELEASE.md) and [Windows upgrade notes](windows/RELEASE.md).

This is a separate notebook. It cannot connect to the Python assistant’s vault, send a message or operate other apps. Dictation and the optional wake listener require microphone access. The desktop control project still requires its Windows device check.

## Install a preview

| Device | Steps | Limits |
|---|---|---|
| Android 9 or later, arm64-v8a or x86_64 | Check the package hash. Open the [Android APK](android/RELEASE.md) in Files and use Android’s installation prompt. Send a message or choose Private notebook to save records. | Allow 8 GB free before downloading. The APK has a temporary preview signature. Keep a backup before uninstalling or switching to a build with another signing key. The app can use the Internet for reviewed requests. Dictation asks for microphone permission and needs Android 12+ and an installed on-device recognizer. Text still works without a microphone. |
| Windows 10 or 11 x64 | Choose one [Windows installer](windows/RELEASE.md), compare its SHA-256 and choose **Install**. Reopen **OPTIMUS AI** from Start. | Unsigned previews. Allow about 6 GB free for 4B or 2 GB for Mini. Requires .NET Framework 4.8, Microsoft Edge WebView2 Runtime and Visual C++ x64 runtime. |

Use a unique passphrase of at least 12 characters and keep it somewhere safe. There is no recovery service. On Windows, run `Get-FileHash` followed by the path of the downloaded package to print its SHA-256 checksum.

## Ask a question

Start in **Offline chat** or open **Private notebook** and choose **Ask**. Type a question or press **Dictate**. Review the transcript first. Choose **Read aloud** to speak an answer. Windows uses installed System.Speech recognizers and voices. Android requires installed offline language resources. Availability varies by language, device and ROM. Stop silences voice and discards pending replies. A request already sent can still finish at its provider and incur a charge.

| Control | What happens | Data leaving this device |
|---|---|---|
| Ask locally | A read-only query checks local entries and the intent model. Try “What should I do today?” or “What do I know about Python?” | No request |
| Offline chat · Android | Runs Qwen3-4B Q3_K_S with llama.cpp on the CPU. Uses at most one prior exchange. No notebook records are attached automatically. | No request |
| Offline chat · Windows | 4B includes Qwen3-4B Q3_K_S. Mini includes Qwen2.5-0.5B-Instruct Q4_K_M. Both use llama.cpp on the CPU with one previous exchange. | No request |
| Research | Shows the exact topic before sending. Retrieves Wikipedia excerpts and, with deep review on, Crossref publication titles and DOI links. No full-text claim. | Approved topic and ordinary network metadata |
| Ollama · Windows | Asks qwen2.5:1.5b on the machine’s loopback address, if installed separately. | A reviewed question to a local service |
| AI server | Uses the [optional private gateway](gateway/README.md) for an operator-managed Ollama or OpenAI backend. | Approved question, mode flags, gateway authentication and network metadata |

Deep review and web sources start enabled. Deep review expands the daily brief, includes publication leads in Research and raises the generation budget for local models. On an authorised OpenAI gateway it requests high reasoning effort and up to three search calls. Web access still needs a reviewed request. No API key or credit is included. Offline answers can be incorrect. The 0.5B model is intended for quick drafting. No model has control of notebook writes.

See [model results](training/README.md), [integration notes](INTEGRATION.md) and [release checks](VERIFICATION.md).

## Live sync and hands-free use

[Pairing instructions, privacy, troubleshooting and limitations](DEVICES.md). Start with disposable entries on two devices you own. Export a backup before pairing. Deletions propagate.

On Windows, open Activity → Start pairing. Choose the private adapter and confirm. On Android, open Stats → Live sync, enter that adapter’s address and the 32-character session key, then approve. The client exchanges encrypted snapshots about every 12 seconds while unlocked. Use the Stop controls to disconnect. Pairing resets on lock.

In Ask, select an English language and choose Hands-free. Say “Hey Optimus” and pause. Follow-up dictation uses an installed recognizer. The wake model can miss speech or wake incorrectly. Use the visible Stop button. Never rely on spoken cancellation alone.

## First session

Enter this in **Today**, choose **Review**, inspect the three steps, then choose **Run plan**.

```text
task Revise Python && expense 45 tea && prepare my week
```

The app saves a task, adds ₹45 to this month’s spending and displays the next seven days. It distributes open tasks from oldest to newest, starting today in IST. It has no information about your calendar. Up to eight commands share one write. A rejected step leaves the previous state intact.

| Input | Result |
|---|---|
| `remember My study slot starts at 8 pm` | Stores a fact on this device |
| `find study` | Returns dated matches ranked by shared words and word rarity |
| `note Matrices have a quiz on Friday` | Adds a searchable note |
| `card What is a tuple? \| An ordered, immutable sequence` | Adds a card. Reveal it and choose **Again** or **Got it** |
| `habit Read a chapter` | Creates a daily check-in |
| `draft Dear Professor, could I review my paper?` | Saves an unsent draft |
| `kaam Revise loops`, `kharcha 25 chai`, `یاد رکھو چائے` | Examples of Hinglish and Urdu aliases |
| `brief`, `tasks`, `budget`, `review` | Shows a summary, open tasks, current INR total or due cards |

**Notebook** (Notes on Android) searches your entries. The desktop view also filters by category. **Undo** on Today restores one prior state until locking. **Forget** requires confirmation, removes the linked training example and clears undo. Existing backup files retain their earlier contents. **Activity** (Stats on Android) shows model feedback, local storage usage and recent operation labels (50 displayed on Android, 500 retained). Local API spend is ₹0. The UI does not meter charges at an external gateway. An explicitly enabled Android wake session uses a foreground service. No subscription is required.

## What actually learns

Type an unlabelled phrase like `zirconium recap`. Change the category to **habit**, check the training option, then run the plan. Try the phrase again. The predicted category should change. Remove the saved example to remove its influence.

The separate [trained intent router](training/README.md) classifies questions. A multinomial naive Bayes model counts words in a small seed corpus and up to 500 owner-approved examples, with additive smoothing. Unknown words alone default to a note. Explicit commands take priority. Predictions can propose a task, habit, note, memory or draft. They cannot execute a command. The Activity comparison counts accepted suggestions before incorporating each reviewed example. It excludes explicit commands and shows the sample size. The metric measures agreement with the chosen labels. It does not establish task success or general intelligence.

## Storage and recovery

- A passphrase derives an AES-256-GCM key through PBKDF2-SHA256 with 600,000 iterations and a random 16-byte salt. Each write uses a fresh random 12-byte IV. Android stores an encrypted snapshot in a private file using AtomicFile. Windows stores the encrypted snapshot in the local WebView2 profile. The encoded limit is 3,000,000 characters. Small personal collections suit this design.
- The backup button in **Activity** (Stats on Android) exports encrypted JSON. Transfer it privately. On a fresh installation choose the restore option before creating a notebook, choose the file and enter the original passphrase. Confirm the contents on the second device before relying on the copy. Restoring an exported file is independent of live sync. Never clear the only working copy.
- Android uses app-private storage with system backup disabled. Windows keeps the WebView profile in `%LOCALAPPDATA%\\Ayaan\\OptimusNotebook\\Profile` when uninstalled. Anyone who can control an unlocked device or modify the installed app could read data. Use OS account protection and disk encryption. No secret filter is comprehensive. Keep account details, one-time codes and passwords out of free text.
- Lock hides the notebook and removes the active session reference. The app also locks when Android stops the activity or Windows hides the document and after roughly five minutes without input. JavaScript cannot guarantee physical memory erasure. Exported files, keyboard history and OS metadata are outside the vault.

## Source and checks

- `android/native` builds and packages Qwen, llama.cpp and Vosk. `LocalAssets`, `Engine`, `WakeService` and `WakeDecision` manage extraction, streaming generation and local microphone sessions.
- `android/Peer.java`, `web/replica.js`, `web/pairing.js`, `windows/PeerHost.cs` and `windows/Pairing.cs` implement the paired session and merge protocol.


| Path | Purpose |
|---|---|
| `training/`, `web/weights.js` | Reproducible MASSIVE classifier, notices and quantised parameters |
| `gateway/` | Optional operator-managed HTTP service behind a private TLS proxy |
| `web/assistant.js`, `talk.js` | Local answers, speech controls and external request review |
| `web/engine.js` | Command parsing, model, search, planning, review intervals, metrics |
| `web/vault.js` | Encryption, integrity checks and restore |
| `web/index.html`, `style.css`, `app.js` | Desktop UI and explicit step review |
| `android/` | Native views, Java command engine, classifier, encrypted file and APK build |
| `windows/` | WinForms host, WebView2 integration and per-user NSIS installer |
| `checks/` | Engine behaviour, UI, encrypted round-trip and package contents |

Run the checks from this directory. Use Node.js 22 or later and Python 3.12 with Playwright. The browser tests serve the bundle on a temporary loopback port. Set `CHROME_BIN` if supplying your own Chromium binary.

```sh
node checks/engine.cjs
node checks/model.cjs
node checks/stress.cjs
python checks/test_gateway.py
python checks/workspace.py
python -m pip install playwright
python -m playwright install chromium
python checks/browser.py
python checks/paired_ui.py
# Install Mono with mcs and set JSON_JAR as described below.
bash checks/peer.sh
```

For a cross-platform data check, set `JSON_JAR` to the absolute path of [org.json 20240303](https://repo.maven.apache.org/maven2/org/json/json/20240303/) and run `sh checks/interop.sh` with a JDK and Node. This exercises Android’s Java engine on the JVM. Desktop JavaScript decrypts its backup and appends a task. Java then imports the desktop file and verifies both entries. Test data includes Unicode text and a disposable passphrase.

### Build Android on Linux

Install a JDK, Android SDK Platform 35 and Build Tools 35.0.0. Set `ANDROID_HOME` to that SDK directory. The script also supports Eclipse compiler 3.39 via the optional `ECJ` JAR path. Keep your signing key in a private location and back it up securely. Run key generation only once, using the same password for the key and store.

```bash
# Install Android NDK r27c, CMake and Ninja. Use Python 3.12 and a JDK.
export ANDROID_NDK_HOME="$ANDROID_HOME/ndk/27.2.12479018"
export MOBILE_CACHE="$HOME/optimus-android-cache"
python android/native/assets.py
bash android/native/compile.sh
bash android/native/link.sh
export SIGN_KEY="$HOME/optimus-private.p12"
keytool -genkeypair -keystore "$SIGN_KEY" -storetype PKCS12 -alias optimus -keyalg RSA -keysize 3072 -validity 10000
read -rs -p "Keystore password " SIGN_PASS
export SIGN_PASS
sh android/build.sh
export BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
python checks/android/verify.py
unset SIGN_PASS
```

### Build the Windows 3.2.1 installers

From the app folder in a clean checkout on x64 Windows, use Python 3.12, .NET Framework 4.8 with its targeting pack and Inno Setup 6. Run the following in PowerShell.

```powershell
python .\windows\windows_build.py
```

The builder downloads the WebView2 SDK, Windows CPU runtime, model files and licences, verifies their hashes and builds two per-user installers under `dist`. Allow 12 GB of build space. Distribution files contain the model and runtime, plus the app, UI and attribution files. Never place private content in build inputs. The installed app loads the model on demand and releases its process after each response.

The [Windows workflow](../.github/workflows/windows-app.yml) runs the two installers on a clean runner. The UI probe loads the installed assembly and uses an isolated WebView2 profile. It stays outside the installers. The checks require both a correct arithmetic response and the ability to stop the inference process, save a two-step plan, lock, reopen the encrypted notebook and return to an empty chat. For a manual test follow [the public guide](windows/RELEASE.md). Use disposable data until you have verified backup and restore.

### Legacy Windows build on Linux

Use Mono 6.12 with WinForms and System.Web.Extensions, Python 3.12 and NSIS 3.11 supporting amd64 Unicode. Set `SPEECH_REF` to the absolute path of System.Speech.dll from the [Microsoft .NET Framework 4.8 reference assemblies](https://www.nuget.org/packages/Microsoft.NETFramework.ReferenceAssemblies.net48/1.0.3). Windows supplies the runtime assembly. Extract [Microsoft.Web.WebView2 1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) to a separate directory. Point `WEBVIEW_SDK` to its absolute path. The runtime is separate from the SDK.

```sh
# Omit MODEL_CACHE to build Lite only. Use a private build cache outside Git.
export MODEL_CACHE="$HOME/optimus-model-cache"
sh windows/build.sh
export BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
python checks/packages.py
```

The package check uses 7-Zip. Set `SEVEN_ZIP` to its executable if the command is not `7z`. It checks the APK signature, alignment, manifest, executable architecture, the native Android class and byte-for-byte equality of the packaged Windows UI with the tested files. The full build downloads a digest-pinned official Qwen GGUF and CPU runtime, includes their licence notices and checks the installed payload against those inputs. A package inspection cannot establish that a Windows desktop launches the app.

### Optional native cross-check on Linux

Run `bash checks/host.sh` with JDK 17+, FFmpeg built with Flite, g++, Python vosk 0.3.45, the same JSON_JAR and the prepared MOBILE_CACHE. Set JAVA_HOME to your JDK, LINUX_LLAMA to the directory with the Linux x64 llama.cpp b13171 shared libraries and GGML_BACKEND_PATH to the full path of a compatible CPU backend from that directory. The host test uses the same C++ entry points as the APK. Device libraries and microphone drivers differ. See [the recorded findings](VERIFICATION.md).

### Device acceptance

Use a disposable notebook for the first pass. Turn on airplane mode. Create the example batch, close the app, reopen, unlock, search for Python, mark the task done and verify that it leaves the open list. Back up, restore on a clean second installation and verify the ₹45 total. A modified backup and a wrong passphrase must fail. Check lock on backgrounding, Windows removal and Android file picker cancellation. Native results and exact package hashes belong in the build report.

Inter and Noto Sans Arabic are bundled with their OFL notices. The Windows installer includes the WebView2 SDK redistribution notice.

### Isolated Android model test

Use only a disposable emulator with your own test signing certificate and the matching app already installed. The optional instrumentation APK stays separate from the installer and customer builds. Run from the app directory with the same SDK and test signing environment as the main APK.

```sh
bash checks/android/build.sh
adb install dist/OptimusCheck.apk
adb shell am instrument -w in.ayaan.optimus.full321.checks/in.ayaan.optimus.ModelProbe
adb uninstall in.ayaan.optimus.full321.checks
```

The test opens the launcher, asks for the sum of two and two, observes a reply of 4, stops a second request, creates a disposable notebook and locks and reopens it. Look for `result=ANDROID_FULL_PASS` and `firstAnswerMs`. An instrumentation exit code alone is insufficient. The [CI workflow](../.github/workflows/android-full.yml) builds the two CPU libraries independently and runs the packaged app with Wi-Fi and mobile data disabled on a disposable Android 12 emulator. A physical phone still needs the [device trial](DEVICES.md).
