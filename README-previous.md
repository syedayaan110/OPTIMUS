# OPTIMUS Chat 2.0

**[Download OPTIMUS AI for Android · 1.94 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.5.0-preview1/OPTIMUS-AI-0.5-Android.apk)** · [Setup and test results](https://github.com/syedayaan110/OPTIMUS/blob/3084f1546251e0cfb5462a823162dbba38c28813/docs/next/INSTALLATION_ANDROID.md)

The Android 0.5 preview runs offline without an API key. Use a 64-bit ARM or x86 device on Android 9 or newer. Allow about 8 GB free before downloading.

**[Open OPTIMUS Chat 2.0](https://optimus-chat.vercel.app)** · New conversational app: [setup, engines, privacy and limits](web/README.md). Run `Start-OPTIMUS-Chat.cmd` on Windows after installing Node.js 22 and Ollama. The legacy automation assistant below remains available; its notebook demo is not a generative chatbot.

---

# OPTIMUS

*Optimized Personal Thinking Intelligence and Multitasking Utility System*

**[Try OPTIMUS in your browser](https://optimus-ayaan.vercel.app/)** &nbsp; · &nbsp; [Leave a review](https://github.com/syedayaan110/OPTIMUS/issues/2) &nbsp; · &nbsp; [Report a bug](https://github.com/syedayaan110/OPTIMUS/issues/new?template=bug_report.yml) &nbsp; · &nbsp; [Browse the demo code](https://github.com/syedayaan110/OPTIMUS/tree/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/demo)

I’m [Ayaan Hasan](https://github.com/syedayaan110). I created OPTIMUS to keep track of coursework, notes and everyday spending in one place. I want to be able to type one line between classes, see exactly what will change and undo the whole thing if I get it wrong.

My goal is to build the best personal assistant I can for everyday work on a phone and laptop. **The notebook is open for testing.** I’m working on making offline answers faster on Android, checking voice controls in real rooms and keeping two devices in sync when the connection drops.

## Try OPTIMUS

[![OPTIMUS browser preview showing the command, sample notebook, task count and spending](docs/optimus-preview.webp)](https://optimus-ayaan.vercel.app/)

[Open the live preview](https://optimus-ayaan.vercel.app/) on a phone or computer. No install, account or API key is needed. The example is already in the box.

```text
task Revise Python && expense 45 tea && prepare my week
```

1. Choose **Review plan**. You should see a task, an expense and a weekly plan. Nothing has changed yet.
2. Choose **Run plan**. Look for *Revise Python* in the plan, three open tasks and ₹45 spent.
3. Select **How much have I spent?** under the examples. Then choose **Undo**. You should be back to two tasks and ₹0.

Try your own wording or the Hinglish example. **Use made-up details.** The preview works in this tab and resets on refresh. It can answer questions about the sample notebook. It has no access to your other apps, microphone or files.

**What would make you come back tomorrow?** [Tell me what you tried and where you got stuck](https://github.com/syedayaan110/OPTIMUS/issues/2). GitHub requires a sign-in to comment. Reviews are public, and the app never attaches your notebook to them.

## What you can use today

| Edition | What you can test | Where to start |
|---|---|---|
| Browser preview 0.4 | Commands, notebook questions, flashcards, expenses, a weekly plan and one-step undo. Changes last until refresh. | [Live demo](https://optimus-ayaan.vercel.app/) · [Build and test](https://github.com/syedayaan110/OPTIMUS/tree/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/demo) |
| Python assistant | Persistent encrypted records in SQLite, transaction rollback, undo after restart and optional local models. Windows voice and desktop checks are still open. | [Windows setup](#quick-start-on-windows) · [Test a failed write](#try-a-failed-transaction) |
| Android and Windows notebook | The Android 0.5 preview bundles Qwen3-4B and a private notebook. Windows 0.4 remains experimental. | [Android download and tests](https://github.com/syedayaan110/OPTIMUS/blob/3084f1546251e0cfb5462a823162dbba38c28813/docs/next/INSTALLATION_ANDROID.md) · [Windows source and setup](https://github.com/syedayaan110/OPTIMUS/blob/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/app/README.md#build-windows-on-linux) |

## Inside the 0.5 development build

I’m testing a private workspace for Windows and Linux. It connects Qwen3-4B to llama.cpp on the same computer. I can ask about a document, check an exact quote and export the result. **The public demo above uses the smaller, temporary notebook.** It cannot access anyone’s local model or personal files.

[Download the 0.5 source ZIP](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/next/local-intelligence.zip) · [Setup and screenshots](https://github.com/syedayaan110/OPTIMUS/blob/next/local-intelligence/docs/next/PROJECT_OVERVIEW.md) · [CPU comparison](https://github.com/syedayaan110/OPTIMUS/blob/next/local-intelligence/docs/next/PERFORMANCE_REPORT.md) · [Review the changes](https://github.com/syedayaan110/OPTIMUS/pull/4)

The Linux suite passed 34 tests with one Windows-only skip. I’m keeping the development build in draft while I check microphone reliability, resource use and recovery on real devices. [The test report](https://github.com/syedayaan110/OPTIMUS/blob/next/local-intelligence/docs/next/TEST_REPORT.md) includes failures and steps to reproduce the checks.

## How I check progress

[![Python CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml/badge.svg)](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml)

- **Browser.** The [Chromium checks](https://github.com/syedayaan110/OPTIMUS/blob/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/demo/test_public.py) cover a fresh visit through Undo, a rejected batch, note lookup, flashcard review and refresh. They passed at four screen widths from 360 to 1,344 pixels.
- **Python.** [18 tests passed and one Windows test was skipped](https://github.com/syedayaan110/OPTIMUS/actions/runs/49050002330). One test includes 20 scripted outcomes, with 17 completions and three expected refusals.
- **Language.** The [seven-category classifier](https://github.com/syedayaan110/OPTIMUS/blob/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/app/training/README.md) matched 7,903 of 8,853 held-out English, Hindi and Urdu text requests (89.27%). That figure measures intent classification. Voice accuracy and end-to-end task completion need separate tests.

I set the direction for OPTIMUS and use AI coding tools to help with implementation, debugging, tests and documentation. The [training notes](https://github.com/syedayaan110/OPTIMUS/blob/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/app/training/README.md#data-and-attribution) credit Amazon MASSIVE and SLURP. The native experiments use a pretrained Qwen model.

[Reviewer guide](docs/reviewer-guide.md) · [Architecture and costs](docs/architecture.md) · [Threat model](docs/threat-model.md) · [Test plan](#test-plan-and-evidence) · [Windows device checklist](evidence/device-gate-status.txt)

## Try a failed transaction

In the local Python edition, what happens if OPTIMUS records a ₹90 lunch and then tries to complete a task that doesn't exist? The whole batch fails. Reopen the database and the balance is still ₹45 for tea. One undo removes the tea and the original study task together.

In a fresh Python 3.11 or 3.12 virtual environment, run these commands from the repository root.

```bash
python -m pip install -r requirements.txt
python -m scripts.demo
```

[Read the actual output](evidence/offline-demo.txt) · [Inspect the demo](scripts/demo.py) · [Portable test results](evidence/portable-regression.txt)

The demo creates a temporary database, disables optional language models and removes its files when it finishes. It works offline after dependency installation.

## Quick start on Windows

[Download the Python edition](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/main.zip), extract it and open `Start-OPTIMUS.cmd` from the extracted folder. The launcher uses the installed Python launcher and downloads dependencies on first use. For manual setup, follow the steps below.

1. For this PowerShell setup path, install 64-bit Python 3.11 from [Python for Windows](https://www.python.org/downloads/windows/) with its launcher and Tcl/Tk. Extract the entire ZIP into a user-writable directory. Open PowerShell in the folder containing this README. Use your standard Windows account.
2. Check the project folder first. If the first line prints `False`, open the extracted folder that contains `Start-OPTIMUS.cmd` before continuing. Setup creates the environment and runs the text tests.

```powershell
Test-Path .\scripts\Setup.ps1
.\scripts\Setup.ps1
.\.venv\Scripts\python.exe -m optimus
```

3. Try a real multi-step command. Inside OPTIMUS enter these lines one at a time. The last line displays the saved plan after you restart.

```text
remember study start = 22:00
task Revise Python loops && task Solve three MT149 problems && expense 45 tea
prepare my week
show week
```

The weekly command reads pending tasks and spending, assigns up to fourteen 25-minute blocks over seven days in IST, and saves a private plan. Task entry order determines priority. Calendar availability is unknown. No calendar invitation is sent. Change the start with `remember study start = 21:30`. `undo` restores the state immediately before the latest successful write, including a multi-step write or weekly plan. `dry task Practice slicing` previews without applying a change. `audit` shows the latest 50 traces.

Other examples include `yaad rakho city = Lucknow`, `kaam jodo Python revision`, `کام دکھاؤ`, `نوٹ کل ریاضی پڑھنا ہے`, `find notes ریاضی`, `kharcha kitna hai`, `draft Dear Professor, may I attend the lab session?` and `list drafts`. Exact rule verbs are in optimus/router.py. Arbitrary conversation needs a model.

**If PowerShell blocks downloaded scripts**, review Setup.ps1, then use `Unblock-File .\scripts\Setup.ps1` if your account's policy allows it. For manual text-only setup, run these commands.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest -v tests.test_brain
.\.venv\Scripts\python.exe -m optimus
```

## Optional local natural-language model

Install [Ollama](https://ollama.com/download/windows). For a private installation set the user environment variable `OLLAMA_NO_CLOUD=1` and restart the Ollama server so it inherits that setting. Use a genuinely local downloaded model. For an initial trial with this laptop:

```powershell
ollama pull qwen2.5:0.5b
$env:OPTIMUS_FAST_MODEL = "qwen2.5:0.5b"
.\.venv\Scripts\python.exe -m optimus
```

Enter `ask Explain a Python list in two sentences`. For model-suggested actions inspect the exact plan before approving. For a stronger model, install a second model that fits available memory and set `OPTIMUS_STRONG_MODEL` to its installed tag. Complexity routing tries that model for planning/coding questions. It falls back once if the alternative is configured. Two model tags are optional. Launch the tray from the shell with the same variables, or set them in your Windows user environment and sign back in for autostart. The local model API uses IPv4 loopback, disables proxies and rejects redirects. Chat is advisory. The startup examples select a small model for memory reasons. Its answers and multilingual quality need owner evaluation. The model is released after each request to favor idle RAM over cold-start latency.

## Windows desktop and voice

```powershell
.\scripts\Setup.ps1 -Desktop -VoiceModels
.\.venv\Scripts\python.exe -m desktop
```

This installs Python packages, Chromium, the multilingual Whisper small weights and a small English Vosk model. It requires internet for installation and sufficient free disk space. Speech recognition runs on CPU afterward. For an alternate local model path set `OPTIMUS_STT_DIR` or `OPTIMUS_WAKE_DIR`. Keep the project as the working directory. Use the 64-bit interpreter for the worker memory limits.

| Operation | How it works |
|---|---|
| Show text entry | Ctrl+Alt+Space or tray → Show. Closing the window hides it in the tray. |
| Dictate | Click Dictate and wait for Listening. Click again to finish or speak for up to eight seconds. Review the transcript and press Run. Audio is held in memory. |
| Wake | Click Wake mic and wait for active status. The installed English detector uses “hey computer”. It opens dictation. The command can then be English, Hinglish or Urdu. |
| Stop | Ctrl+Alt+Esc, STOP or the tray menu. With wake listening active, say “stop computer”. Voice recognition has detection latency. Stop closes supervised worker jobs and latches execution until Resume → Approve preview. |
| Read aloud | Click Read aloud for the last textual result. Uses installed Windows voices. Turn wake listening off first. |
| Desktop tools | Type `help`. List windows and system status run locally. Calculator, a one-time local screen preview and two official documentation pages require preview approval. A page can never initiate another tool. |
| Low power | Click Low power to cancel active desktop work, turn off voice and browser workers, and use rules-only routing in the tray. The setting persists. |
| Autostart | Rerun setup with `-Desktop -AutoStart`. This places a user startup shortcut. Remove OPTIMUS.lnk from `shell:startup` to disable. |
| Clean exit | Tray → Exit latches stop. Reopen, Resume and approve before running the next command. |

To inspect files, create a plain folder named `OptimusWorkspace` in your Windows user profile, or set `OPTIMUS_WORKSPACE` to a dedicated absolute directory. Copy in the files you want inspected. `list workspace files` lists regular files directly inside it. `find duplicates` checks equal-size candidates with SHA-256 and reports matching names. Both are read-only. The scanner skips links, directories and reparse points, bounds the entry count and read volume, and declines scans when a file changes.

The foreground client starts with the signed-in user. Traditional Windows services cannot operate the interactive desktop directly. No elevated service is installed. Readable media goes only to the local preview. No clipboard, camera or continuous screen recording. Browser network access is limited to the two fixed documentation URLs, with no cookies or browser profile. Pages are rendered offline. If rendering fails, a plain HTML text reader displays the excerpt and source. Desktop preview approvals are one-use and bound to the action shown. Red operations are handed to the owner in the official app.

## Android

[Download the Android APK](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.5.0-preview1/OPTIMUS-AI-0.5-Android.apk) · [Checksum and release notes](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.5.0-preview1) · [Source for this build](https://github.com/syedayaan110/OPTIMUS/tree/android-v0.5.0-preview1/app/android)

Open OPTIMUS AI and send a short question. The first message extracts the bundled model. Keep the screen open. For saved tasks, notes and expenses, choose **Private notebook**. This preview has a one-time signing certificate. Back up your notebook before switching builds.

[Android 12 emulator checks](https://github.com/syedayaan110/OPTIMUS/actions/runs/49148644993) passed for offline arithmetic, cancellation and notebook locking. The first reply took 40.9 seconds including setup. Real phone performance, microphone quality and battery use still need testing. Urdu and Hinglish responses can be inaccurate. The phone app cannot run the Python desktop controller.

## Test plan and evidence

| Gate | Run | Evidence and interpretation |
|---|---|---|
| P0 | `python tests/gate0.py` | Checks named architecture and threat-model artifacts. |
| P1 | `python -m unittest -v tests.test_brain tests.test_entry` | 20 scripted outcomes include 17 expected completions and 3 expected refusals. Additional tests exercise transaction rollback, undo, privacy, model fallback, HTTP wire format and CLI reopens. Model contract tests use fixtures. |
| P2 portable | `python -m unittest -v tests.test_desktop` | Tests previews, stale approval rejection, cancellation logic, persistent stop, reader fallback and fetch contract. Tests using actual Windows or Chromium need the target environment. |
| P2 device | `.\.venv\Scripts\python.exe -m scripts.device_gate` | Start with other OPTIMUS instances exited. Runner launches a fresh tray against a temporary DPAPI vault. Follow its prompts and retain evidence/windows-device.json. It exits nonzero on a failed or incomplete run. |
| P3–P7 | See docs/architecture.md | Ordered acceptance criteria. They are planned work. |

The device runner measures peak idle working set across the tray process tree over ten seconds. It asks you to exercise real global shortcuts, cancel a running dictation, hear the stop phrase and check screen-preview expiry. It records only numeric voice errors, reference length and human judgments for three sample phrases. Roman and Devanagari Hinglish can represent the same speech and yield very different word error rates. Use a larger, independently transcribed regional sample for any dictation product comparison. The short device gate is a smoke test.

The Linux benchmark excludes typing time, vault creation/unlock, cold model load and network. The 20-case suite is a regression fixture, distinct from the later frozen owner benchmark. The assembly has no paid API client. Logged API cost is exactly ₹0 for this build. Evidence does not establish week-over-week improvement, hosted costs, Windows latency, or a 2 GB idle measurement.

## What could go wrong

| Symptom | Action |
|---|---|
| Windows key cannot decrypt database | Sign in as the original Windows user on the original machine. Preserve the original folder. Do not overwrite it by reinitializing. |
| Voice worker exits or microphone is silent | Check Settings → Privacy → Microphone, desktop-app permission, default input and 16 kHz support. Use Dictate with wake disabled if the driver allows only one capture stream. |
| Slow first transcript | Wait for local model loading. Use text for short commands. Never execute a questionable transcript. |
| Wake or hotkey failure | Verify wake enabled and model installed. Another program can own the shortcut. Free the shortcut and relaunch; startup fails closed for desktop work. |
| Model unavailable / timeout | Use `help` for deterministic commands. Check local model tag and that Ollama is running under your user. |
| Reader cannot fetch | Check internet, allowlisted HTTPS source and timeout. Redirects and unexpected content are refused. Use the official site manually. |
| Stop after an action already committed | Use `undo` for the latest private write after resuming. Close Calculator yourself. A completed fetch cannot be recalled. An external Ollama server may finish inference after client cancellation. |
| Unexpected stop during desktop work | Inspect audit. A started trace without a completion means uncertain. Read state before retrying. |
| Laptop offline, phone unavailable | Local text tools continue. Phone pairing and remote stop are pending. |
| Lost data or too much history | With OPTIMUS closed, back up the whole brain folder privately. Encrypted state uses a single snapshot and one undo checkpoint. It is intended for small personal datasets. |
| Text appears sensitive | Keep credentials in the OS vault. Known patterns are refused. No detector can identify every arbitrary secret entered as free text. Screenshot previews and window titles can reveal content already visible on your device. |

Windows data defaults to `%LOCALAPPDATA%\OptimusBrain` outside this project. Payloads and audit entries are encrypted with AES-GCM; a current-user DPAPI envelope protects the data key. Non-Windows text mode prompts for a passphrase. Filesystem metadata, presence of the stop flag and record count are visible. The security boundary is the signed-in user's account. The audit stores time, tool names, status and available timing/cost fields. It omits raw command text, speech and outputs. Desktop child operations have start/end records; the owner can correlate by local time. Full argument replay, multi-device command IDs, cloud providers, semantic RAG, learned skills and the dashboard belong to subsequent work.

<details>
<summary>Repository map</summary>

```text
OPTIMUS/
  README.md
  Start-OPTIMUS.cmd                  Windows text launcher
  requirements.txt                  Text dependencies
  requirements-desktop.txt          Windows integrations
  optimus/
    __init__.py
    __main__.py                     Interactive CLI and one-shot command
    actions.py                      Typed tools and task postconditions
    core.py                         Plan, preview, transaction, undo and audit
    router.py                       Offline rules, local model routing and fallback
    store.py                        Encrypted SQLite state and audit
  desktop/
    __init__.py
    __main__.py                     Tray, permission previews, kill latch and UI
    files.py                        Bounded workspace listing and duplicate detection
    hotkeys.py                      Global Windows shortcuts
    plugins.py                      Desktop tools and isolated documentation reader
    reader.py                       Lightweight HTML-to-text fallback
    supervisor.py                   Windows Job Object and worker IPC
    voice.py                        Wake, stop phrase, dictation, review and TTS
  scripts/
    __init__.py
    demo.py                         Isolated offline transaction walkthrough
    Setup.ps1                       User-level installation and optional autostart
    models.py                       Explicit speech model downloads
    device_gate.py                  Windows device acceptance and JSON receipt
  tests/
    __init__.py
    gate0.py                        Design completeness check
    test_brain.py                   Scripted outcomes, policy, encryption, rollback
    test_entry.py                   CLI reopening, model wire protocol, word scoring
    test_desktop.py                 Browser, approval binding and stop controls
  docs/
    architecture.md                 MVP/full choices, INR model and all phase gates
    personality.txt                 Runtime personality
    threat-model.md                 Threats, mitigations and recovery
  evidence/                         Captured test output; device receipt on your run
```

</details>
