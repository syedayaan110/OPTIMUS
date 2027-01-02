<p align="center"><a href="https://optimus-chat.vercel.app"><img src="assets/portfolio-banner.svg" width="100%" alt="Open OPTIMUS"></a></p>

# OPTIMUS

**[Launch OPTIMUS](https://optimus-chat.vercel.app)** · [Visitor guide](web/README.md) · [Set up a shared model](web/README.md#enable-shared-chat-for-all-visitors) · [Optional browser guide](browser-guide/README.md)

I started OPTIMUS to keep my revision plans, reminders and notes together. In 3.2 you can also ask about a file, check a web source or turn a goal into a list of tasks.

The web app works without a login. When [Shared AI is enabled](https://optimus-chat.vercel.app/api/shared), visitors can chat without their own API keys. The [owner page](https://optimus-chat.vercel.app/owner) tests and saves one provider key for the site. Personal keys entered in chat settings stay in that tab.

**In the web workspace** · Type `/` for commands or try `/day` to turn your open tasks into focus blocks. Use **Copy code** to copy a single snippet. The arrow above the composer returns you to the newest reply. To pause animations, choose **Chat options → Reduce motion**.

**Try it without a key.** Ask “What is the latest Node.js version?” Choose **Search** after reviewing the query, then check the release date in a numbered source. You can also type “Add task: revise integration” and open **Daily briefing** to see the task.

For the optional Node.js launcher, [download the source ZIP](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/main.zip), extract it and double-click **Start-OPTIMUS-Chat.cmd** with Node.js 22 or newer installed. Leave the terminal running for scheduled routines to continue after you close the tab.

[![CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml/badge.svg)](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml) · [![Python coverage gate](https://img.shields.io/badge/Python_coverage_gate-95%25-087f8c)](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml)

**Windows 3.2.1 preview** · [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v3.2.1-preview1/OPTIMUS-AI-3.2.1-Windows-4B-x64.exe) · [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v3.2.1-preview1/OPTIMUS-AI-3.2.1-Windows-Mini-x64.exe) · [How to install](docs/WINDOWS_APP.md)

**Android 3.2.1 preview** · [4B APK · 1.94 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v3.2.1-preview1/OPTIMUS-AI-3.2.1-Android.apk?download=1) · [Release and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v3.2.1-preview1) · [How to install](docs/ANDROID_APP.md)

**Upgrading from 3.2 or 0.6?** Save an encrypted notebook backup first. Windows Mini and 4B share an installation. Android installs alongside the older preview. Follow the guide for your device before restoring. [Previous full guide](README-previous.md)

**Inside the installed apps** · Choose **Open workspace** for Deep think, files, reviewed web search, routines and the model selector. Choose **On device** for the included model. If the host enables Shared AI, the workspace can use it without a personal key. Workspace history is stored locally outside the encrypted notebook.

[Documentation index](docs/INDEX.md) · [Installation](#quick-start-on-windows) · [Architecture](#architecture) · [Verification](#verification-and-limitations) · [Contributing](CONTRIBUTING.md)

## Start here if you're new

**[Read the beginner guide](docs/BEGINNER_GUIDE.md)** for a plain-English explanation, a no-install browser tour, Windows setup from scratch, sample commands with expected results, and troubleshooting.

1. [Open OPTIMUS](https://optimus-chat.vercel.app) to try the search example above. [The chat walkthrough](docs/BEGINNER_GUIDE.md#6-chat-32) explains how to choose a model.
2. Try the [historical notebook demo](https://optimus-ayaan.vercel.app/) for a disposable example of commands and undo.
3. Run the [local Python demo](#try-a-failed-transaction) to inspect how a failed write rolls back.
4. Read the [architecture](docs/architecture.md) and [test results](docs/INTELLIGENCE.md#release-checks).

## Editions

| Edition | Status | Start here |
| --- | --- | --- |
| Windows app 3.2.1 | Bundled 4B or Mini, encrypted notebook and workspace. Unsigned preview installers. | [Downloads and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v3.2.1-preview1) |
| Python assistant | Main branch; deterministic tasks, encrypted state, undo and optional Ollama | [Windows setup](#quick-start-on-windows) |
| Chat 3.2 | Web research, shared or personal chat, Deep think and routines | [Open app](https://optimus-chat.vercel.app) · [Web guide](web/README.md) |
| Original notebook demo | Historical disposable browser demo; separate from the current web app | [Notebook demo](https://optimus-ayaan.vercel.app/) |
| Android 3.2.1 | Bundled 4B, encrypted notebook and workspace. Physical phone tests pending. | [Android install and verification](docs/ANDROID_APP.md) |
| Local intelligence workspace | Python 3.14 preview for separate encrypted projects and reviewed changes | [Setup](docs/next/PROJECT_OVERVIEW.md) · [Test record](docs/next/TEST_REPORT.md) |

## Quick start on Windows

For the Windows app, [choose one installer](docs/WINDOWS_APP.md), open it and select **Install**. Open **OPTIMUS AI** from Start. Choose **Open workspace** for the full interface. Python, Ollama and API keys are optional for other editions. These installers run independently.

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

Choose **Settings → Intelligence engine** to see which chat options are available. **Shared AI** uses the host’s quota. **Cloud** uses a personal key for the current tab. **In browser** runs Qwen3 on compatible WebGPU hardware. [Hosting your own copy](web/README.md#enable-shared-chat-for-all-visitors) requires server settings to enable shared chat.

For **Local PC**, install Node.js 22 or newer and Ollama. Run `ollama pull qwen3:0.6b` once if this example model is missing.

```powershell
ollama list
$env:OPTIMUS_FAST_MODEL = "qwen3:0.6b"
node web/local.mjs
```

Open `http://127.0.0.1:8787`. Browser history uses unencrypted localStorage. On-device model downloads require compatible hardware.

## Android

[Download experimental APK (1.94 GB)](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v3.2.1-preview1/OPTIMUS-AI-3.2.1-Android.apk?download=1) · [Release notes and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v3.2.1-preview1)

[Installation guide](docs/ANDROID_APP.md) · [Android source](https://github.com/syedayaan110/OPTIMUS/tree/android-v3.2.1-preview1/app/android)

In the old app choose **Private notebook → Stats (Activity) → Save encrypted backup**. In 3.2 choose **Restore encrypted backup** before creating a new notebook. Keep the old app until you verify the copy. Android 3.2 has a separate package and preview signature. Physical-device performance remains unverified.

## Architecture

| Path | Responsibility |
| --- | --- |
| [optimus/](optimus/) | Command routing, typed tools, transactional execution and state |
| [desktop/](desktop/) | Windows tray, approval previews, voice and supervised tools |
| [web/public/](web/public/) | Browser interface, app shell and owner form. Deployed as `optimus-frontend-ayaan`. |
| [web/api/](web/api/) | Hosted chat, [shared model access](web/api/shared.js), [research](web/api/research.js) and owner settings. The `optimus-chat` project keeps the [public URL](https://optimus-chat.vercel.app). |
| [web/](web/) | [Deployment guide](web/DEPLOYMENT.md), shared modules, tests and local launcher |
| [browser-guide/](browser-guide/) | Optional Chrome and Edge extension for reviewed actions on a selected tab |
| [app/](app/) | [Native app guide](app/README.md), Android, Windows, local model runtimes and notebook pairing |
| [backend/](backend/) | Separate local workspace for reviewed actions, documents and project memory |
| [tests/](tests/) | Portable and desktop test cases |
| [docs/](docs/) | Architecture, threat model and reviewer guide |
| [evidence/](evidence/) | Recorded checks and pending device gates |

## Verification and limitations

- [Web CI](https://github.com/syedayaan110/OPTIMUS/actions/runs/52635486171) passed the Python and Node.js jobs. The web suite passed 109 tests. [Two browser profiles](web/shared_browser_test.py) exercised the shared route with a simulated provider.
- [Seven public research checks](web/smoke.mjs) passed on 28 December 2026. [The verification report](docs/INTELLIGENCE.md#release-checks) separates live lookups from model tests.
- [Windows installer tests](https://github.com/syedayaan110/OPTIMUS/actions/runs/52633452454) passed on Windows Server 2025 for both editions. Physical laptop trials remain open.
- [Windows device status](evidence/device-gate-status.txt): physical device gate pending.
- [Android emulator checks](https://github.com/syedayaan110/OPTIMUS/actions/runs/52633452604) covered the package, offline model, workspace launch, encrypted notebook and research. Physical phone tests remain open.
- [Threat model](docs/threat-model.md): privacy and permission limits. No claims of unrestricted autonomous control or production security.

<img src="assets/saiyan-divider.svg" width="100%" alt="Seven Dragon Balls section divider">

## Contributing and provenance

I’m [Syed Ayaan](https://github.com/syedayaan110), the maintainer of OPTIMUS. If something breaks, please include the app version, your operating system and a short example using fictional data. The [reviewer guide](docs/reviewer-guide.md) shows how to reproduce the tests.

The installed apps use pretrained Qwen models. See the [model and dataset credits](README-previous.md#how-i-check-progress) for the earlier experiments. This README grants no additional license.
