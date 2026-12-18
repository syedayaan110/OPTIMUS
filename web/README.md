# OPTIMUS 2.1 · personal intelligence

[Open OPTIMUS](https://optimus-chat.vercel.app) · [Architecture, validation and limits](../docs/INTELLIGENCE.md) · [Windows](../docs/WINDOWS_APP.md)

## Try it without a download

1. Ask **What is 17 times 9?** The calculator runs on this device.
2. Ask **What is the latest Python version?** Check the proposed public topic, then choose **Search**. Compare the release listings. Select a number to open its source, or expand the source list to read the passages.
3. Ask **Research sleep deprivation and memory**. When only excerpts are available, read the linked abstracts for population, methods and uncertainty. A source reference alone cannot validate an interpretation.
4. Select **＋ File**, open a small UTF-8 text or CSV file, and ask about a specific line or subject. Tap the filename to detach it. Switching chats clears the attachment.
5. **Transfer chat** creates a passphrase-protected copy. Move the file yourself, then import it on the other device with the same passphrase. Use a strong unique passphrase. Losing it prevents decryption.

## Choose a mode

| Mode | Behaviour |
|---|---|
| Auto | Uses question cues and recent context to select a direct answer, reasoning or a reviewed web query. |
| Think | Requests a checked solution from the selected engine. A date-sensitive question may require a separate search. |
| Research | Offers an editable public query. Skipping or cancelling sends nothing to the search providers. |
| No web | Disables search. Cloud inference still uses the network when selected. For private answers use a loaded local model. |
| Attached file | Takes priority over web modes. Extracts selected passages locally. Cloud file analysis requires an additional preview and confirmation. |

General conversation requires an engine. A fresh browser can read public sources, extract passages and calculate without downloading several GB. For model-assisted research in browser mode, open **Model settings** and load the model first. A model comparison only appears if the citation checks succeed.

| Engine | Setup and costs |
|---|---|
| Browser | WebLLM and Qwen3 4B. Needs a compatible WebGPU adapter, network access for initial assets and enough GPU memory. Local inference has no provider bill. |
| Local PC | Node.js 22 with a loopback-only server and Ollama. No web host can reach your PC's Ollama through this app. |
| Cloud | Enter your own Vercel AI Gateway key in settings. Gemini 2.5 Flash Lite is the default. The higher-cost Flash option is opt-in. Provider charges and limits apply. |
| Optional web search | A personal Brave Search API key adds wider discovery. Only pages on the reading list can be fetched. No key is necessary for the built-in sources. |

## Local Windows setup

On an 8 GB laptop, try an already installed model first. Open PowerShell **in the OPTIMUS repository folder**. Check that `Test-Path .\web\local.mjs` returns `True`. The standalone installers have their own model and require none of these commands.

```powershell
ollama list
$env:OPTIMUS_FAST_MODEL = "qwen3:0.6b"
node .\web\local.mjs
```

If the model is missing, run `ollama pull qwen3:0.6b` once. Open [the local app](http://127.0.0.1:8787) with the terminal running. Choose **Local PC** in settings. Try **Think** with a short calculation and verify the result. To use another installed model on harder questions, set `OPTIMUS_REASON_MODEL` before starting Node. With no override, the launcher asks for 4B and tries 1.7B and 0.6B on model-not-found responses. Lower memory models make more mistakes. Use local-only tags in Ollama.

## Data handling

- The web app keeps up to 30 conversations in unencrypted browser storage. Anyone with that browser profile can read them. Delete private conversations and avoid shared computers. Plain JSON export is unencrypted.
- File questions and file replies stay in the tab and are excluded from history and transfer. Supported types include TXT, MD, CSV, JSON, logs, HTML, XML and selected source files up to 500 KB. No macros or scripts run. There is no OCR, PDF, Office or image parser in this release.
- The server receives the reviewed search topic. Query terms reach relevant source providers. An approved cloud model receives relevant conversation context or the reviewed query and excerpts. Keys stay in page memory until you clear them or reload. Only enter keys on trusted deployments.
- Transfer files use AES-256-GCM and PBKDF2-SHA256. Web imports create a separate copy of up to 100 messages. The native apps use the last completed exchange. Transfer preserves text, and live source cards stay in the original browser. Research again to refresh citations.
- This app has no permission to run device commands. Private notebook pairing remains separate.

## Verification and deployment

From `web`, run `npm test`, `node --check public/app.js` and `node --check local.mjs`. For UI tests start the launcher, then run `python browser_test.py` with Python Playwright and Chromium installed. The UI tests intercept provider requests and use synthetic data. Run `node smoke.mjs` for the seven fixed public research checks, then repeat the first three prompts above. The full validation record lists which tests used a real provider.

The Vercel project uses the `web` directory as root, `public` as output and the two Node functions in `api/`. Include `retrieval.js` and `public/intelligence.js` with the functions. Deploy a protected preview, check sources, tests, file privacy and layout, then publish the same files to production. The Vercel project is managed separately from the GitHub merge. No server credential is necessary.
