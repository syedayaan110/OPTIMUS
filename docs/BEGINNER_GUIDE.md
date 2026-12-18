# OPTIMUS: beginner walkthrough

[Project home](../README.md) | [Documentation index](INDEX.md) | [Reviewer guide](reviewer-guide.md)

## 1. What does it do?

Imagine a notebook that understands commands such as "task Review Python" and "expense 45 tea". OPTIMUS is an experimental personal assistant that can store these records locally, combine commands and undo a previous successful change. The separate Chat 2.1 interface adds conversational model access. It is not a finished universal assistant.

| Term | Simple meaning |
| --- | --- |
| Local | Runs on your own computer. |
| Transaction | Related changes are saved together, or not saved at all. |
| Rollback | Cancels a failed batch without leaving partial changes. |
| Undo | Reverses a previous successful change. |
| LLM | A language model that generates text; it may make mistakes. |
| Ollama | Software that runs supported language models locally. |
| SQLite | A database stored on the computer. |

## 2. Pick the right edition

| I want to... | Start here |
| --- | --- |
| Install a Windows app with a built-in offline model | [Windows 4B and Mini](WINDOWS_APP.md) |
| Try commands without installing software | [Historical notebook demo](https://optimus-ayaan.vercel.app/) |
| Try actual local task storage and undo | [Offline Python walkthrough](#4-run-the-local-python-edition) |
| Chat with a language model | [Chat 2.1 walkthrough](#6-chat-21) |
| Inspect Android experiments | [Android release](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1) |
| Review future development | [Draft workspace PR](https://github.com/syedayaan110/OPTIMUS/pull/4) |

These are different editions. A feature shown in one is not automatically available in the others.

### Get the Windows app without a terminal

Choose **one** Windows download · [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-4B-x64.exe) · [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-Mini-x64.exe). Open the installer, select **Install**, then open **OPTIMUS AI** from Start. If Windows blocks this unsigned preview, keep its protection enabled. See [the illustrated guide](WINDOWS_APP.md) for signatures, checksums and prerequisites.

Type a short question and press **Enter**. Open **Private notebook** to save tasks. The PowerShell walkthrough in section 4 covers the separate Python version and is unnecessary for the installed Windows app.

## 3. Browser notebook: no installation

Open the historical notebook demo in a fresh tab. Use fictional information. Follow the [reviewer guide](reviewer-guide.md#in-a-browser-without-installing-anything).

1. Click **Review plan**. Expect a preview of three steps, with two existing sample tasks and ₹0 spent.
2. Click **Cancel**. Nothing should be saved.
3. Review again, then click **Run plan**. Expect three open tasks and ₹45 spent.
4. Ask **How much have I spent?**, then click **Undo**. The sample returns to two tasks and ₹0.
5. Enter `task Never saved && expense -1 wrong` in Command and review it. The invalid expense should reject the whole batch.
6. Refreshing restores the original sample. This older demo is disposable; it does not prove persistent local storage.

If the hosted demo is unavailable or differs from this version, try the local walkthrough below. Do not enter secrets or real financial information.

## 4. Run the local Python edition

### Install the prerequisites

Install [Python 3.11](https://www.python.org/downloads/) and [Git](https://git-scm.com/downloads). Open PowerShell on Windows. Check that both are available:

~~~powershell
py -3.11 --version
git --version
~~~

### Download and isolate the project

~~~powershell
git clone https://github.com/syedayaan110/OPTIMUS.git
cd OPTIMUS
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
~~~

A virtual environment keeps dependencies separate from other Python projects. These commands use its interpreter directly, so activation and PowerShell execution-policy changes are unnecessary. Alternatively, use GitHub's Code → Download ZIP and open the extracted folder containing requirements.txt.

### Run the safe disposable demo first

~~~powershell
.\.venv\Scripts\python.exe -m scripts.demo
~~~

No model, API key or personal vault is required. The script uses a temporary database.

| Stage | Expected result |
| --- | --- |
| Preview a task | No saved change |
| Save task and tea expense | One task, ₹45 |
| Try lunch expense and finish nonexistent task 57 | Batch rejected; still one task and ₹45 |
| Reopen database | Saved records remain |
| Undo | No tasks, ₹0 |
| Finish | Checks passed. Temporary database removed. |

See [actual recorded output](../evidence/offline-demo.txt) and [demo code](../scripts/demo.py).

### Try an interactive session

~~~powershell
.\.venv\Scripts\python.exe -m optimus --home ./review-vault
~~~

Use a new test folder, not your real vault. Enter each line at the optimus prompt:

~~~text
help
task Revise Python
list tasks
expense 45 tea
total expenses
undo
total expenses
exit
~~~

Expected: the task appears, expense total becomes ₹45, undo reverses the expense and the total returns to ₹0 in a fresh vault. Exit closes the assistant. The review vault is persistent, unlike the disposable demo; don't put private information in it or commit it to GitHub.

On macOS/Linux the equivalent virtual-environment interpreter is `.venv/bin/python` after creating it with `python3.11 -m venv .venv`. Windows-specific desktop features are not promised there.

## 5. How the Python edition works

Input → command router → validated actions → transaction → encrypted local storage → result. A failed batch should not write half its changes. Model-generated plans require explicit approval where applicable.

Read in this order:

1. [Command-line entry](../optimus/__main__.py): what commands the user can enter.
2. [Demo](../scripts/demo.py): the simplest end-to-end example.
3. [Core](../optimus/core.py): how execution is coordinated.
4. [Actions](../optimus/actions.py): registered operations.
5. [Store](../optimus/store.py): persistence.
6. [Router](../optimus/router.py): optional model routing.
7. [Architecture](architecture.md) and [threat model](threat-model.md): deeper design and limitations.

## 6. Chat 2.1

Open [OPTIMUS](https://optimus-chat.vercel.app). Try **17 times 9**, then **Research sleep deprivation and memory**. Open a citation and check the actual passage. To try a document, select **＋ File**, choose a small text file and ask a specific question. The [validation record](INTELLIGENCE.md) explains which tests used a real provider.

The chat interface is separate from the command assistant; ordinary chat does not control your desktop. See [web instructions](../web/README.md).

- Browser mode: requires compatible WebGPU and a multi-GB Qwen3 4B download.
- Local PC mode: requires Node.js 22, Ollama and a model your hardware can handle.
- Cloud mode: requires your own Vercel AI Gateway key on the hosted deployment; requests may incur charges. Do not share keys.

For local PC mode, install Node.js 22 and [Ollama](https://ollama.com/download), start Ollama and open PowerShell in the repository root. If Qwen3 0.6B is missing, run `ollama pull qwen3:0.6b` once.

~~~powershell
ollama list
$env:OPTIMUS_FAST_MODEL = "qwen3:0.6b"
node web/local.mjs
~~~

Open http://127.0.0.1:8787, select Local PC (Ollama) in settings, and send a simple message such as "Explain a Python list". Keep the terminal open. Model answers vary. A slow or incompatible machine can use the deterministic Python demo instead. Browser history is stored unencrypted in localStorage. Avoid sensitive chats or shared computers.

## 7. Android preview

Read the [Android installation guide](ANDROID_APP.md) before downloading. Keep the previous installation until you have confirmed your backup and the new app. Native chat transfer moves the last complete exchange. It leaves the encrypted notebook separate.

The [release](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1) includes an approximately 1.94 GB experimental APK and checksum file. Read the release notes before installing, verify the downloaded checksum, and use a test device. Do not bypass device security protections. Physical-device performance and compatibility remain unverified.

## 8. Test and troubleshoot

From the local repository root:

~~~powershell
.\.venv\Scripts\python.exe -m pip install "playwright>=1.48,<2"
.\.venv\Scripts\python.exe -m unittest -v tests.test_brain tests.test_entry
~~~

For web tests, run `npm test` inside web/. Mocked web tests are not evidence of real-model inference.

| Problem | First check |
| --- | --- |
| Python or Git not recognized | Install the prerequisite and reopen the terminal. |
| Module not found | Run commands from the repository root with the virtual-environment interpreter. |
| Model download fails | Check network and free storage; use the offline command demo meanwhile. |
| Local chat cannot connect | Ensure Ollama and the Node server are running; inspect terminal errors. |
| Device feature fails | Check the documented platform requirements; see [device status](../evidence/device-gate-status.txt). |

Report bugs with OS, Python/Node version, steps, expected result and actual result. Remove credentials and personal data. [Contributing](../CONTRIBUTING.md) | [Issues](https://github.com/syedayaan110/OPTIMUS/issues) | [CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml).

## 9. What is not established

Passing portable tests does not establish Windows microphone or desktop compatibility, Android physical-device performance, production security or unrestricted autonomous execution. Chat and command execution are separate. See [verification and limitations](../README.md#verification-and-limitations) and [project provenance](../README.md#contributing-and-provenance). This guide describes expected behavior from the code and recorded evidence, not a new hardware test.
