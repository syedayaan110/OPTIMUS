# OPTIMUS 3.1 · Screen guide and ongoing routines

## Try the new features

1. **Schedule a reminder.** Type “Remind me in 20 minutes to revise integration”. Review the time and select Schedule. The inbox tray in the top bar shows results. You can mark a reminder read, dismiss it, or snooze it by ten minutes.
2. **Track a goal.** Say “Follow up on my Python project every weekday at 7 PM”. Select Schedule. Open Routines → Progress to save up to 20 progress notes. Continue in chat places the last four notes in a fresh draft for review. Sending the draft puts those notes in the model context and chat history.
3. **Watch a public topic.** Try “Track Python releases daily at 9 AM”. Review and approve the exact public query. Use Run now for an immediate check without moving the next scheduled check. Later checks compare the excerpt text and links with the previous result. Unchanged scheduled results are suppressed. An empty result is flagged for review. Open a report to follow sources or download a text copy.
4. **Ask for screen help.** Choose Screen guide. Select a screenshot or use Capture screen for one frame. Drag over private areas to cover them. Set a vision-capable model under Settings before choosing the image. Approve the preview before sending. Markers are estimates. They never click the screen. Close the panel or clear the image to discard it. Cancelling after sending cannot retract a provider request.
5. **Operate a browser tab.** Install the [optional tab guide](../browser-guide/README.md). The extension can find visible controls, type into eligible empty fields, scroll and activate selected navigation controls after preview. It is separate from the screenshot guide and requires no API key.
6. **Open a Windows app.** With the PC launcher, type “Open Calculator” or “Open Notepad” and confirm the request. Only these two Windows executables are allowed. The app reports launch requests and does not claim that a window is visible.

## Where work runs

| Edition | Scheduling and storage |
| --- | --- |
| PC launcher | The local Node process checks every 15 seconds, even with no tab open. Leave the terminal and PC on. The latest 40 inbox items and up to 20 routines are stored unencrypted in .optimus/routines.json inside the current user’s home folder. Anyone with access to this local account or launcher can see those routines. |
| Hosted web preview | A browser timer checks every 12 seconds while the tab is able to run. State stays in this origin’s browser storage. Background throttling, sleep and closing the tab can delay checks. Preview URLs have separate storage. |

The two editions do not sync. A missed recurring run catches up once on restart. A time without a date means the next occurrence in the scheduler’s local time zone. Reminders and goal notes stay local unless you share them. Approved research queries go to the built-in public sources. Routines never receive chat or search API keys. Browser notifications are optional, need an open tab, and show a generic notice. This is not a dependable wake-up alarm.

For visual guidance choose a specific installed Ollama vision model on the PC or a supported cloud preset with image input. Qwen3 0.6B text mode cannot inspect images. Cloud analysis transmits the reviewed frame and question through the app server to the selected provider. Browser capture and microphone support vary. Screenshots are not kept in chat history. Local commands, saved notes and routine results are separate from encrypted chat transfer.


## Start on Windows

1. Install [Node.js](https://nodejs.org/) 22 or newer. Extract the entire source ZIP.
2. Double-click **Start-OPTIMUS-Chat.cmd** at the project root. Leave the terminal open. If the tab does not appear, open [OPTIMUS on this computer](http://127.0.0.1:8787/).
3. Try **Daily briefing** or ask “What is the latest Node.js version?” and review the search query. These work without a model. For ordinary conversation, connect one of the engines below.

On macOS or Linux run `node web/local.mjs` from the project root. No npm install is required to run the app. The server listens only on 127.0.0.1. Keep the same address and browser profile to see previous chats. To move a chat between origins use **Transfer chat**. When the app is hosted, open it on a phone and choose the browser’s Install app or Add to Home Screen option if available. Use your profile at the bottom of the sidebar to set your name.

### Option 1 · Local model

Start [Ollama](https://ollama.com/download) and run `ollama list`. If you already have `qwen3:0.6b`, choose it under **Settings → Local PC**. Otherwise run `ollama pull qwen3:0.6b` once. A larger model can improve results at a cost in memory and speed. Automatic mode checks Qwen3 4B, 1.7B and 0.6B. Choose a different installed local chat model explicitly. Use **Test model** before starting a long task. Use trusted local models and disable cloud access in Ollama if you require offline operation. Discovery filters entries flagged as remote.

Set OPTIMUS_FAST_MODEL and OPTIMUS_REASON_MODEL to change automatic preferences. Set OPTIMUS_THREADS to an integer from 1 to 16 if you need to limit CPU parallelism. A hosted site cannot run the local launcher on your PC.

### Option 2 · Use your own key

Choose **Settings → Cloud**. Paste the key in the masked model field. Verify the destination, use **Test model** and choose **Apply settings**. The test sends a short message that may count against the provider quota. Recognizable key prefixes suggest a provider. Choose the provider before pasting an ambiguous key. Changing providers clears the field.

| Provider | Default model |
| --- | --- |
| [OpenRouter](https://openrouter.ai/keys) | openrouter/free |
| [Google](https://aistudio.google.com/apikey) | gemini-3.1-flash-lite |
| [Groq](https://console.groq.com/keys) | openai/gpt-oss-20b |
| [OpenAI](https://platform.openai.com/api-keys) | gpt-5-mini |
| [Mistral](https://console.mistral.ai/api-keys/) | mistral-small-latest |
| [Vercel AI Gateway](https://vercel.com/ai-gateway) | google/gemini-2.5-flash-lite |

OpenRouter’s [free router](https://openrouter.ai/docs/guides/routing/routers/free-router) selects an available free model. Availability, limits, privacy and credits depend on the provider. Keep the model field empty for the preset or enter a supported chat model ID. There is no automatic cross-provider fallback. Gateway’s optional adaptive setting can try Flash and fall back to Flash Lite on some provider errors.

For another bearer-token Chat Completions API, set an operator-controlled HTTPS base (including its API version) before starting the local server. In PowerShell, replace the example address below with the service’s actual endpoint.

```powershell
$env:OPTIMUS_BASE_URL = "https://example.org/v1"
node web/local.mjs
```

Select **Custom** and enter that service’s key and model ID. Confirm the hostname in Settings. The server appends /chat/completions. Providers requiring a different protocol, headers, or payment may not work. There is no bundled cloud credential. Paste credentials only into trusted copies of this app. A reload clears active keys. The model ID and provider preference persist.

### Option 3 · Browser model

Choose **In browser** on a supported WebGPU device. It loads a third-party WebLLM runtime and several GB of Qwen3 4B assets. For isolation, reload between WebGPU and key-based use. The full browser model and voice services require compatible hardware and browser support.

## Useful requests

| Try saying or typing | Effect |
| --- | --- |
| Brief me | Shows the local date, open tasks and focus timer |
| Add task: revise integration | Adds a task in this browser |
| Start a 25 minute timer | Alerts in this tab when time runs out |
| Remember that I prefer short examples | Requests permission to save a preference |
| /plan prepare for a Python quiz in three days | Proposes editable tasks. Review and select before saving |
| 17 times 9 | Calculates locally |
| Latest Python version | Offers to check public release listings |
| Research sleep deprivation and memory | Retrieves relevant sources, including abstracts when available |

Tap the microphone to dictate and review the text. The speaker button opts into reading new responses. English, Hindi and Urdu availability depends on your browser and OS. Speech services may process data online. The microphone is not always on. Timer alerts require the tab to remain open and can be delayed by sleep. Briefings do not have access to your external accounts.

## Search and thinking

Auto chooses a route. **Web search** forces a reviewed lookup. **Deep think** asks the model for a draft, then makes a second request to check and revise it. The second pass may use more quota. You can combine both controls. The label shows when only a first pass was available. Large drafts can exceed the review budget. Calculations, local commands, direct release data, headline lists and weather use dedicated paths. No web disables search, while a selected cloud model still processes chat online.

Public queries are editable and sent only after approval. Keyless retrieval covers selected reference, documentation, scholarly, news, public office and weather sources. The Google News RSS fallback displays dated headlines separately and may be unavailable. Optional Brave or Tavily search expands coverage. Use a separate search-provider key. Excerpts from general search results remain labeled. Only allowlisted hosts can be read by the page fetcher. Sources are untrusted. Check dates, populations and original publications yourself.

Research uses the approved query and selected excerpts. Coverage and numeric and quotation checks can reject an unsupported generated summary. In that case OPTIMUS returns excerpts. A valid quote does not establish that a conclusion follows from it. A review by the same model can still miss an error.

## Privacy and limitations

- Local tools run in this browser. History, tasks and saved preferences use ordinary unencrypted browser storage. Anyone with access to the profile could read them. Use a separate browser profile on shared computers. Chats are limited to the 30 most recent saved conversations.
- The service worker stores the static interface for offline reopening. It does not cache API requests, uploaded files, credentials or downloaded model weights. Browsers may evict cached data. Offline local tools still work when the shell is available. Search and cloud answers require internet. Ollama requires the local launcher.
- Model and search keys travel through the app server to the selected provider. A model receives recent conversation context. Saved preferences are excluded unless enabled under Memory. With that setting on, up to six preferences are included with ordinary prompts. Answers may repeat their contents. Local commands and file turns are excluded from regular history, transfer, and search follow-ups. Filtering cannot catch every possible secret.
- Attach UTF-8 text, code, Markdown, CSV or JSON up to 500 KB. File questions use up to four passages and turn off search. Review excerpts before cloud processing. Files never become search queries.
- Use Transfer chat for an encrypted copy of up to 100 shareable messages. Remember the passphrase. The ordinary JSON export is plain text. Tasks, timers and saved preferences do not sync.
- The model cannot execute arbitrary commands, access a camera, operate accounts, or send messages. Tasks are checklist items. Use the optional browser guide for supported page actions. Keep previous native installers separate. This version upgrades the shared web app and PC launcher.

## Verification

With Node.js 22 or later, run `cd web` followed by `npm test`. Start the local launcher in a second terminal. From web run `node smoke.mjs` for seven live public lookups. Run `python browser_test.py` and `python companion_browser_test.py` and `python routines_browser_test.py` with Python Playwright and Chromium installed. Set CHROME_BIN to the Chromium executable if necessary. Browser model calls and key tests use synthetic fixtures. The live script sends only its fixed public questions. Results depend on network and provider availability.

The historical baseline and earlier native preview results remain in [the 2.1 report](../docs/INTELLIGENCE.md). Manrope is distributed under [the SIL Open Font License](public/manrope-license.txt).
