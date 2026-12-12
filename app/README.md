# OPTIMUS Notebook · preview 0.1

Plan a week, review flashcards and keep a searchable notebook offline. A native Java app on Android and a WebView2 app on Windows share an encrypted backup format. Neither needs Python, an API key or a server.

This is a separate notebook. It cannot connect to the Python assistant’s vault or operate your phone, browser, camera, microphone or other apps. The desktop control project still requires its Windows device check.

## Install a preview

| Device | Steps | Limits |
|---|---|---|
| Android 9 or later | Check the package hash. Open `OPTIMUS.apk` in Files and use Android’s installation prompt. Open OPTIMUS and create a passphrase. | The APK has a temporary preview signature. Keep a backup before uninstalling or switching to a build with another signing key. This build uses native Android controls and requests no permissions. |
| Windows 10 or 11 x64 | Check the package hash. Run `OPTIMUS-Setup-x64.exe` from a standard account. Open **OPTIMUS** from Start. | Unsigned preview. Requires .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. If Windows blocks it, leave device protections in place. Build and sign a reviewed copy before wider distribution. |

Use a unique passphrase of at least 12 characters and keep it somewhere safe. There is no recovery service. On Windows, `Get-FileHash .\\OPTIMUS.apk` or `Get-FileHash .\\OPTIMUS-Setup-x64.exe` prints the SHA-256 checksum.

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

**Notebook** searches your entries. The desktop view also filters by category. **Undo** on Today restores one prior state until locking. **Forget** requires confirmation, removes the linked training example and clears undo. Existing backup files retain their earlier contents. **Activity** shows model feedback, local storage usage and recent operation labels (50 displayed on Android, 500 retained). API spend is ₹0. No background activity or subscription is required.

## What actually learns

Type an unlabelled phrase like `zirconium recap`. Change the category to **habit**, check the training option, then run the plan. Try the phrase again. The predicted category should change. Remove the saved example to remove its influence.

A multinomial naive Bayes model counts words in a small seed corpus and up to 500 owner-approved examples, with additive smoothing. Unknown words alone default to a note. Explicit commands take priority. Predictions can propose a task, habit, note, memory or draft. They cannot execute a command. The Activity comparison counts accepted suggestions before incorporating each reviewed example. It excludes explicit commands and shows the sample size. The metric measures agreement with the chosen labels. It does not establish task success or general intelligence.

## Storage and recovery

- A passphrase derives an AES-256-GCM key through PBKDF2-SHA256 with 600,000 iterations and a random 16-byte salt. Each write uses a fresh random 12-byte IV. Android stores an encrypted snapshot in a private file using AtomicFile. Windows stores the encrypted snapshot in the local WebView2 profile. The encoded limit is 3,000,000 characters. Small personal collections suit this design.
- The backup button in **Activity** exports encrypted JSON. Transfer it privately. On a fresh installation choose the restore option before creating a notebook, choose the file and enter the original passphrase. Confirm the contents on the second device before relying on the copy. There is no automatic reconciliation. Never clear the only working copy.
- Android uses app-private storage with system backup disabled. Windows keeps the WebView profile in `%LOCALAPPDATA%\\Ayaan\\OptimusNotebook\\Profile` when uninstalled. Anyone who can control an unlocked device or modify the installed app could read data. Use OS account protection and disk encryption. No secret filter is comprehensive. Keep account details, one-time codes and passwords out of free text.
- Lock hides the notebook and removes the active session reference. The app also locks when Android stops the activity or Windows hides the document and after roughly five minutes without input. JavaScript cannot guarantee physical memory erasure. Exported files, keyboard history and OS metadata are outside the vault.

## Source and checks

| Path | Purpose |
|---|---|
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
python -m pip install playwright
python -m playwright install chromium
python checks/browser.py
```

For a cross-platform data check, set `JSON_JAR` to the absolute path of [org.json 20240303](https://repo.maven.apache.org/maven2/org/json/json/20240303/) and run `sh checks/interop.sh` with a JDK and Node. This exercises Android’s Java engine on the JVM. Desktop JavaScript decrypts its backup and appends a task. Java then imports the desktop file and verifies both entries. Test data includes Unicode text and a disposable passphrase.

### Build Android on Linux

Install a JDK, Android SDK Platform 35 and Build Tools 35.0.0. Set `ANDROID_HOME` to that SDK directory. The script also supports Eclipse compiler 3.39 via the optional `ECJ` JAR path. Keep your signing key in a private location and back it up securely. Run key generation only once, using the same password for the key and store.

```bash
export SIGN_KEY="$HOME/optimus-private.p12"
keytool -genkeypair -keystore "$SIGN_KEY" -storetype PKCS12 -alias optimus -keyalg RSA -keysize 3072 -validity 10000
read -rs -p "Keystore password " SIGN_PASS
export SIGN_PASS
sh android/build.sh
unset SIGN_PASS
```

### Build Windows on Linux

Use Mono 6.12 with WinForms assemblies and NSIS 3.11 supporting amd64 Unicode. Extract [Microsoft.Web.WebView2 1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) to a separate directory. Point `WEBVIEW_SDK` to its absolute path. The runtime is separate from the SDK.

```sh
sh windows/build.sh
export BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
python checks/packages.py
```

The package check uses 7-Zip. Set `SEVEN_ZIP` to its executable if the command is not `7z`. It checks the APK signature, alignment, manifest, executable architecture the native Android class and byte-for-byte equality of the packaged Windows UI with the tested files. A package inspection cannot establish that a Windows desktop launches the app.

### Device acceptance

Use a disposable notebook for the first pass. Turn on airplane mode. Create the example batch, close the app, reopen, unlock, search for Python, mark the task done and verify that it leaves the open list. Back up, restore on a clean second installation and verify the ₹45 total. A modified backup and a wrong passphrase must fail. Check lock on backgrounding, Windows removal and Android file picker cancellation. Native results and exact package hashes belong in the build report.

Inter and Noto Sans Arabic are bundled with their OFL notices. The Windows installer includes the WebView2 SDK redistribution notice.
