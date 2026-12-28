<p align="center"><a href="https://optimus-chat.vercel.app"><img src="assets/portfolio-banner.svg" width="100%" alt="Open OPTIMUS"></a></p>

# [OPTIMUS](https://optimus-chat.vercel.app)

**[Launch OPTIMUS](https://optimus-chat.vercel.app)** · [Visitor guide](web/README.md) · [Set up a shared model](web/README.md#enable-shared-chat-for-all-visitors) · [Optional browser guide](browser-guide/README.md)

OPTIMUS 3.2 brings chat, web research, goal check-ins, reminders, file questions and screen guidance into one workspace. When the host connects a shared model, visitors can chat without signing in or supplying a key. Chats and preferences stay separate by browser profile.

Try **“What is the latest Python version?”** in Auto mode. Approve the suggested query and inspect the sources. This lookup works even before a model is connected.

For the local app, extract the project, install Node.js 22 or newer and double-click **Start-OPTIMUS-Chat.cmd**. The local launcher can keep scheduled routines running while your tab is closed.

[![CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml/badge.svg)](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml)

**Windows app** · [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-4B-x64.exe) · [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-Mini-x64.exe) · [How to install](docs/WINDOWS_APP.md)

[Android preview release](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1) · [Detailed previous guide](README-previous.md)

[Documentation index](docs/INDEX.md) · [Installation](#quick-start-on-windows) · [Architecture](#architecture) · [Verification](#verification-and-limitations) · [Contributing](CONTRIBUTING.md)

## Start here if you're new

**[Read the beginner guide](docs/BEGINNER_GUIDE.md)** for a plain-English explanation, a no-install browser tour, Windows setup from scratch, sample commands with expected results, and troubleshooting.

1. Try the historical notebook demo if you only want a quick introduction.
2. Run the disposable Python demo to see how actual storage, rollback and undo work.
3. Try Chat 3.2 for conversation, file questions, reasoning and linked research.
4. Read the architecture and tests when you're ready to inspect the code.

## Editions

| Edition | Status | Start here |
| --- | --- | --- |
| Windows app 0.6 | Offline chat and encrypted notebook. Both unsigned preview installers include a model. | [Downloads and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v0.6.0-preview1) |
| Python assistant | Main branch; deterministic tasks, encrypted state, undo and optional Ollama | [Windows setup](#quick-start-on-windows) |
| Chat 3.2 | Shared AI, local tools, multi-provider chat, search and deep thinking | [Chat README](web/README.md) |
| Original notebook demo | Historical disposable browser demo; separate from the current web app | [Notebook demo](https://optimus-ayaan.vercel.app/) |
| Android 0.6 | Experimental prerelease; real-device validation pending | [Android install and verification](docs/ANDROID_APP.md) |
| Local intelligence workspace | Draft development branch; not merged into main | [Draft PR](https://github.com/syedayaan110/OPTIMUS/pull/4) |

## Quick start on Windows

For the Windows app, [choose one installer](docs/WINDOWS_APP.md), open it and select **Install**. Open **OPTIMUS AI** from Start and send a question. Python, Ollama and API keys are optional for other editions. These installers run independently.

### Python edition

Use Python 3.11 or 3.12. From PowerShell:

```powershell
git clone https://github.com/syedayaan110/OPTIMUS.git
cd OPTIMUS
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m scripts.demo
.\.venv\Scripts\python.exe -m optimus
```

Try these commands inside OPTIMUS:

```text
task Revise Python && expense 45 tea
prepare my week
show week
undo
```

The current router defaults to `qwen3:4b`. Ollama is optional for deterministic commands; choose a model that fits your device and set `OPTIMUS_FAST_MODEL` to an installed tag. Keep the Ollama server local-only for private use. Model responses and model-proposed actions are not equivalent to validated task execution. See the [full Windows and voice setup](README-previous.md#windows-desktop-and-voice).

## Try a failed transaction

The demo checks rollback and undo using a temporary database. See the [reviewer guide](docs/reviewer-guide.md), [recorded output](evidence/offline-demo.txt) and [demo source](scripts/demo.py).

## Chat 3.2

See [web/README.md](web/README.md) for shared access, browser WebGPU, local Ollama and personal cloud credentials. For the local web app, install Node.js 22 and Ollama. The example uses an installed 0.6B model. Run `ollama pull qwen3:0.6b` once if it is missing.

```powershell
ollama list
$env:OPTIMUS_FAST_MODEL = "qwen3:0.6b"
node web/local.mjs
```

Open `http://127.0.0.1:8787`. Browser history uses unencrypted localStorage. On-device model downloads require compatible hardware.

## Android

[Download experimental APK (1.94 GB)](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.6.0-preview1/OPTIMUS-AI-0.6-Android.apk) · [Release notes and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1)

[Installation guide](docs/ANDROID_APP.md) · [Android source](https://github.com/syedayaan110/OPTIMUS/tree/android-v0.6.0-preview1/app/android)

Keep any older preview installed and back up its notebook. Android 0.6 has a separate package and preview signature. Physical-device performance remains unverified.

## Architecture

| Path | Responsibility |
| --- | --- |
| [optimus/](optimus/) | Command routing, typed tools, transactional execution and state |
| [desktop/](desktop/) | Windows tray, approval previews, voice and supervised tools |
| [web/](web/) | Chat 3.2 client and shared research API |
| [Native source](https://github.com/syedayaan110/OPTIMUS/tree/preview/intelligence/app) | Android, Windows, local model runtimes and notebook pairing |
| [tests/](tests/) | Portable and desktop test cases |
| [docs/](docs/) | Architecture, threat model and reviewer guide |
| [evidence/](evidence/) | Recorded checks and pending device gates |

## Verification and limitations

- [Main CI](https://github.com/syedayaan110/OPTIMUS/actions/runs/50280057559): portable and web test jobs succeeded. Mocked web tests do not establish real-model inference quality.
- [Windows installer tests](https://github.com/syedayaan110/OPTIMUS/actions/runs/50279143212) passed on Windows Server 2025 for both editions. Physical laptop trials remain open.
- [Windows device status](evidence/device-gate-status.txt): physical device gate pending.
- [Android emulator checks](https://github.com/syedayaan110/OPTIMUS/actions/runs/50279988016): emulator evidence is not real-device validation.
- [Threat model](docs/threat-model.md): privacy and permission limits. No claims of unrestricted autonomous control or production security.

<img src="assets/saiyan-divider.svg" width="100%" alt="Seven Dragon Balls section divider">

## Contributing and provenance

Use fictional data in issue reports. See the [reviewer guide](docs/reviewer-guide.md). This is an AI-assisted engineering project; pretrained model and dataset attribution is retained in the [previous full guide](README-previous.md). No new license is granted by this README.
