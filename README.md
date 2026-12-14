<p align="center"><img src="assets/portfolio-banner.svg" width="100%" alt="OPTIMUS personal AI assistant"></p>

# OPTIMUS

A local assistant prototype for tasks, notes and expenses, with undo and optional language-model chat.

[![CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml/badge.svg)](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml)

**Windows app** · [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.5.0-preview1/OPTIMUS-AI-0.5-Windows-4B-x64.exe) · [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.5.0-preview1/OPTIMUS-AI-0.5-Windows-Mini-x64.exe) · [How to install](docs/WINDOWS_APP.md)

[Chat 2.0](https://optimus-chat.vercel.app) · [Android preview release](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.5.0-preview1) · [Detailed previous guide](README-previous.md)

[Documentation index](docs/INDEX.md) · [Installation](#quick-start-on-windows) · [Architecture](#architecture) · [Verification](#verification-and-limitations) · [Contributing](CONTRIBUTING.md)

## Start here if you're new

**[Read the beginner guide](docs/BEGINNER_GUIDE.md)** for a plain-English explanation, a no-install browser tour, Windows setup from scratch, sample commands with expected results, and troubleshooting.

1. Try the historical notebook demo if you only want a quick introduction.
2. Run the disposable Python demo to see how actual storage, rollback and undo work.
3. Try Chat 2.0 separately if you want language-model conversation.
4. Read the architecture and tests when you're ready to inspect the code.

## Editions

| Edition | Status | Start here |
| --- | --- | --- |
| Windows app 0.5 | Offline chat and encrypted notebook. Both unsigned preview installers include a model. | [Downloads and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v0.5.0-preview1) |
| Python assistant | Main branch; deterministic tasks, encrypted state, undo and optional Ollama | [Windows setup](#quick-start-on-windows) |
| Chat 2.0 | Main branch; separate browser, local PC and user-key cloud modes | [Chat README](web/README.md) |
| Original notebook demo | Historical disposable browser demo; separate from Chat 2.0 | [Notebook demo](https://optimus-ayaan.vercel.app/) |
| Android 0.5 | Experimental prerelease; real-device validation pending | [Release and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.5.0-preview1) |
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

## Chat 2.0

See [web/README.md](web/README.md) for browser WebGPU, local Ollama and user-supplied cloud credentials. Local setup requires Node.js 22 and Ollama:

```powershell
ollama pull qwen3:4b
node web/local.mjs
```

Open `http://127.0.0.1:8787`. Chat 2.0 is separate from desktop automation; browser history is unencrypted localStorage. Browser inference requires compatible hardware and a multi-GB model download.

## Android

[Download experimental APK (1.94 GB)](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.5.0-preview1/OPTIMUS-AI-0.5-Android.apk) · [Release notes and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.5.0-preview1)

Performance and compatibility on physical Android devices have not been verified. Back up the notebook before switching preview builds.

## Architecture

| Path | Responsibility |
| --- | --- |
| [optimus/](optimus/) | Command routing, typed tools, transactional execution and state |
| [desktop/](desktop/) | Windows tray, approval previews, voice and supervised tools |
| [web/](web/) | Chat 2.0 client and API |
| [tests/](tests/) | Portable and desktop test cases |
| [docs/](docs/) | Architecture, threat model and reviewer guide |
| [evidence/](evidence/) | Recorded checks and pending device gates |

## Verification and limitations

- [Main CI](https://github.com/syedayaan110/OPTIMUS/actions/runs/49149437211): portable and web test jobs succeeded. Mocked web tests do not establish real-model inference quality.
- [Windows installer tests](https://github.com/syedayaan110/OPTIMUS/actions/runs/49244086842) passed on Windows Server 2025 for both editions. Physical laptop trials remain open.
- [Windows device status](evidence/device-gate-status.txt): physical device gate pending.
- [Android emulator checks](https://github.com/syedayaan110/OPTIMUS/actions/runs/49148644993): emulator evidence is not real-device validation.
- [Threat model](docs/threat-model.md): privacy and permission limits. No claims of unrestricted autonomous control or production security.

<img src="assets/saiyan-divider.svg" width="100%" alt="Seven Dragon Balls section divider">

## Contributing and provenance

Use fictional data in issue reports. See the [reviewer guide](docs/reviewer-guide.md). This is an AI-assisted engineering project; pretrained model and dataset attribution is retained in the [previous full guide](README-previous.md). No new license is granted by this README.
