<p align="center"><img src="assets/portfolio-banner.svg" width="100%" alt="OPTIMUS personal AI assistant"></p>

# OPTIMUS

**3.1 web and local preview** · [Setup and features](web/README.md). Extract this branch and double-click **Start-OPTIMUS-Chat.cmd** with Node.js 22 or later. Try recurring research watches, goal check-ins, reminders, visual guidance and the [optional browser guide](browser-guide/README.md). Cloud keys are optional. The hosted stable link and native releases below have separate lifecycles.

OPTIMUS is a personal assistant for local conversations, research, tasks, notes and expenses. It runs on Windows, Android and the web.

**[Open OPTIMUS](https://optimus-chat.vercel.app)** · [What changed and what passed](docs/INTELLIGENCE.md) · [How research works](web/README.md)

Ask **“What is the latest Python version?”** in Auto mode. Check the proposed query, choose **Search**, then open the numbered citations. No model download or API key is required for this example. For explanations and follow-up questions, select a model in settings.

[![CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml/badge.svg)](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml)

**Windows app** · [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-4B-x64.exe) · [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-Mini-x64.exe) · [How to install](docs/WINDOWS_APP.md)

[Chat 2.1](https://optimus-chat.vercel.app) · [Android preview release](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1) · [Detailed previous guide](README-previous.md)

[Documentation index](docs/INDEX.md) · [Installation](#quick-start-on-windows) · [Architecture](#architecture) · [Verification](#verification-and-limitations) · [Contributing](CONTRIBUTING.md)

## Start here if you're new

**[Read the beginner guide](docs/BEGINNER_GUIDE.md)** for a plain-English explanation, a no-install browser tour, Windows setup from scratch, sample commands with expected results, and troubleshooting.

1. Try the historical notebook demo if you only want a quick introduction.
2. Run the disposable Python demo to see how actual storage, rollback and undo work.
3. Try Chat 2.1 for conversation, file questions, reasoning and linked research.
4. Read the architecture and tests when you're ready to inspect the code.

## Editions

| Edition | Status | Start here |
| --- | --- | --- |
| Windows app 0.6 | Offline chat and encrypted notebook. Both unsigned preview installers include a model. | [Downloads and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v0.6.0-preview1) |
| Python assistant | Main branch; deterministic tasks, encrypted state, undo and optional Ollama | [Windows setup](#quick-start-on-windows) |
| Chat 3.1 | Preview branch with local tools, multi-provider chat, search and deep thinking | [Chat README](web/README.md) |
| Original notebook demo | Historical disposable browser demo; separate from Chat 2.1 | [Notebook demo](https://optimus-ayaan.vercel.app/) |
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

## Chat 2.1

See [web/README.md](web/README.md) for browser WebGPU, local Ollama and user-supplied cloud credentials. For the local web app, install Node.js 22 and Ollama. The example uses an installed 0.6B model. Run `ollama pull qwen3:0.6b` once if it is missing.

```powershell
ollama list
$env:OPTIMUS_FAST_MODEL = "qwen3:0.6b"
node web/local.mjs
```

Open `http://127.0.0.1:8787`. Chat 2.1 is separate from desktop automation; browser history is unencrypted localStorage. Browser inference requires compatible hardware and a multi-GB model download.

## Android

[Download experimental APK (1.94 GB)](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.6.0-preview1/OPTIMUS-AI-0.6-Android.apk) · [Release notes and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1)

[Installation guide](docs/ANDROID_APP.md) · [Android source](https://github.com/syedayaan110/OPTIMUS/tree/android-v0.6.0-preview1/app/android)

Keep any older preview installed and back up its notebook. Android 0.6 has a separate package and preview signature. Physical-device performance remains unverified.

## Architecture

| Path | Responsibility |
| --- | --- |
| [optimus/](optimus/) | Command routing, typed tools, transactional execution and state |
| [desktop/](desktop/) | Windows tray, approval previews, voice and supervised tools |
| [web/](web/) | Chat 2.1 client and shared research API |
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
