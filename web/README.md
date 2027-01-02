# OPTIMUS 3.2 · Shared AI

**[Open OPTIMUS](https://optimus-chat.vercel.app)**

Try `17 times 9` or ask “What is the latest Node.js version?” and approve the search. When the model selector shows a shared provider, you can also send a chat message directly. No account, extension or personal API key is needed. Shared replies depend on the host’s provider and remaining quota. Deep think can make two requests. Web search asks you to approve the query. To use your own provider, choose **Settings → Cloud**. That field only affects your tab.

If the host has no working key, calculations, tasks, daily briefings and selected live searches still work. See the [first-use walkthrough](../docs/BEGINNER_GUIDE.md#6-chat-32). Choose **In browser** for a local model on compatible WebGPU hardware. Different browser profiles have separate local histories. Anyone using the same profile can see saved history.

## Workspace controls

- Type `/` or select the slash icon by the microphone. Filter the menu by typing, navigate with the arrow keys and use Tab to complete a command. Selecting a suggestion fills the message box for review. Enter sends a completed command. Shift + Enter adds a line.
- Try `/brief` for your day, `/task Read chapter 1` to add a task, or `/focus 25` for a 25-minute timer. These run locally. The web workspace also supports `/day`. The `/plan` command uses your selected model and shows a checklist for review.
- **Copy code** copies one fenced code block. **Copy** below a reply includes the response and numbered source URLs. Clipboard access depends on your browser. Use the down arrow above the composer to return to the latest message.
- Open **Chat options → Reduce motion** to turn off animation for this browser. A reduced-motion preference in your operating system takes priority.

The artwork is drawn at the displayed size and animated using CSS transforms. The packaged workspace shares the interface files in source. Previously released installers keep their original interface.

## Free web chat

The initial public NVIDIA trial was switched off. Gateway refused the live request even though discovery reported a configured endpoint. Check account eligibility before opting in. To use a different provider, follow the [owner setup](#enable-shared-chat-for-all-visitors).

On deployments without the owner vault, with `OPTIMUS_FREE_GATEWAY=1` and no owner key, the web app can request NVIDIA Nemotron 3.5 Lightning Free through Vercel AI Gateway. It uses the deployment identity. No permanent key is stored in the repository or given to visitors.

**Use only public information.** [NVIDIA logs prompts and replies for product improvement](https://vercel.com/ai-gateway/models/nvidia/nemotron-3.5-lightning-free). The website asks for permission before sending a message. Approval ends on reload. This mode skips saved preferences, earlier sessions and file analysis. Approved research excerpts can be sent to the model. Provider availability and rate limits apply. There is no automatic paid model fallback.

Choose **In browser** for local model chat. Packaged 3.2.1 clients lack the new consent form, so use the web link for the free endpoint. An owner-configured provider is still available to compatible installed clients. Set `OPTIMUS_SHARED_ENABLED=0` to turn both shared options off.

## Enable shared chat for all visitors

The [production status](https://optimus-chat.vercel.app/api/shared) shows whether the host has configured a model. New visitors automatically get Shared AI when available. For an older tab, open **Settings → Check for Shared AI**, select **Shared AI** and apply settings. A visitor's personal key stays separate.

### Connect a model on the owner page

1. Set a quota or spending limit at the model provider. Each visitor can spend from this account.
2. Copy the production value of `OPTIMUS_OWNER_CODE` from [project environment variables](https://vercel.com/ayaan-hasan/optimus-chat/settings/environment-variables). Use it only to unlock [Shared AI settings](https://optimus-chat.vercel.app/owner). Anyone with the code can replace or remove the connection. Restrict project access and keep it private.
3. Paste your provider key. Confirm the detected provider or select one if the format is ambiguous. An optional model ID replaces the default. Choose **Test, save and enable**. One short model request uses provider quota. The server requires a valid response before replacing a working key.
4. Open the [public chat](https://optimus-chat.vercel.app) in a fresh profile. New visitors use the active shared model automatically. A visitor who chose another engine can select Shared AI in Settings. Only distribute the public chat link.

The site saves an encrypted provider record in private storage. The model key is never sent back to browsers. Neither the model key nor the owner code goes in the URL or browser storage. The owner tab locks after five minutes of inactivity. Switching models needs no deployment. Existing tabs may ask for a refresh to review a provider change. **Disable shared chat and remove key** replaces the current record with an empty one. For a compromised key, revoke it at the provider as well.

The owner page manages text chat. A custom OpenAI-compatible server needs a trusted HTTPS API base in `OPTIMUS_OWNER_BASE_URL` plus the exact model ID. Set the base once in production and redeploy. The browser cannot supply a destination URL. Before changing a custom endpoint, remove its saved key. For a separate vision model or reasoning model use manual setup below.

### Hosting and recovery

The [deployment guide](DEPLOYMENT.md) covers the two Vercel projects and the single public URL. Change production credentials and quotas in **optimus-chat** only. **optimus-frontend-ayaan** serves static files and needs no model or storage credentials.

The hosted owner route is restricted to `optimus-chat.vercel.app`. Production needs a private Blob store with `BLOB_READ_WRITE_TOKEN`, an independent 32-byte random hex `OPTIMUS_VAULT_KEY` secret, and a separate `OPTIMUS_OWNER_CODE` with prefix `optown_` and 64 random hex digits. Only trusted administrators should have access to that code. Do not copy these variables into previews or commit them. Rotate a leaked owner code in project settings and redeploy. Keep the vault key unchanged while a credential is saved.

A manually configured `OPTIMUS_API_KEY` takes priority and locks the web editor. Remove the saved connection before switching to manual mode. Removing the override restores access to any previously saved vault record. `OPTIMUS_SHARED_ENABLED=0` disables both paths after a redeploy. The vault ignores the older free trial fallback. A storage error stops shared inference until the vault is readable again.

### Optional command-line setup

On a trusted computer install Node.js 22 or later and the [Vercel CLI](https://vercel.com/docs/cli). Run `vercel login` with the account that manages `ayaan-hasan/optimus-chat`. Use a dedicated key approved for public use. Set a provider spending cap first.

1. [Download the repository](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/main.zip) and extract it. On Windows open [scripts/Enable-Shared-Chat.cmd](../scripts/Enable-Shared-Chat.cmd). On other systems run `node scripts/enable-shared.mjs` in the repository.
2. Paste one supported key into the hidden terminal prompt. Verify the provider and model, then type `YES`. The tool tests the default model, replaces only the Production `OPTIMUS_API_KEY` secret through the Vercel CLI and redeploys the existing production site. It sends a second test as a visitor. Both tests can use provider quota.
3. Open [OPTIMUS](https://optimus-chat.vercel.app/) in a private window. A reply to a chat question confirms access. Calculator answers and status labels alone cannot confirm this.

This helper is for the named project and recognizable key formats in the table below. Use the dashboard for custom endpoints, model overrides and keys that need explicit provider selection. If a redeploy or final check fails after the key is saved, check the production settings before retrying. Switch off public model access with `OPTIMUS_SHARED_ENABLED=0` and redeploy. Revoke the provider key to block its use immediately.

### Dashboard setup

These steps are for the deployment owner. Use a dedicated key that permits a public application. Limit its spend at the provider before sharing the site. For a free-only deployment, use a free-only account or model with paid fallback disabled.

1. In the hosting project's **Settings → Environment Variables**, create a **Production** secret named `OPTIMUS_API_KEY` with the provider key as its value. Keep it out of Git, browser code, support messages and chat. Do not use a public prefix.
2. For a recognized key, the site chooses the matching provider and default model. If the prefix is ambiguous, also set `OPTIMUS_PROVIDER` from the table. To choose a specific model, set `OPTIMUS_MODEL` to its exact ID.
3. Save and **redeploy the latest production version**. On Vercel, use **Deployments → latest production deployment → … → Redeploy**. A variable change alone does not update existing deployments.
4. Open the stable URL in a private browser window. Confirm the provider label, select **Settings → Test model**, then try an ordinary question. The test consumes one request. A calculator answer or a search result alone cannot verify the model connection.

The [Windows](../docs/WINDOWS_APP.md) and [Android](../docs/ANDROID_APP.md) 3.2 previews check the same hosted service when you open the workspace. After a redeploy, close the workspace and choose **Open workspace** again. If you selected **On device** earlier, choose **Shared AI** in model settings to switch. Quick chat keeps using the bundled model. A key entered in **Cloud** only applies to that visitor.

To check availability, open the production site and navigate to `/api/shared` on the same origin. A response of `{"enabled":false}` means the shared model is off. An enabled response confirms configuration only. Test a real reply in the app before advertising shared chat.

| Provider value | Recognized prefix | Default chat model |
| --- | --- | --- |
| `openrouter` | `sk-or-v1-` | `openrouter/free` |
| `gemini` | `AIza` or `AQ.` | `gemini-3.1-flash-lite` |
| `groq` | `gsk_` | `openai/gpt-oss-20b` |
| `openai` | `sk-proj-` or `sk-svcacct-` | `gpt-5-mini` |
| `anthropic` | `sk-ant-` | `claude-haiku-4-5` |
| `gateway` | `vck_` | `google/gemini-2.5-flash-lite` |
| `xai` | `xai-` | `grok-4.7` |
| `deepseek` | Specify provider | `deepseek-flash` |
| `mistral` | Specify provider | `mistral-small-latest` |
| `custom` | Specify provider, model and base | Set the model ID explicitly |

A generic `sk-` key could belong to several providers. The server never probes multiple services with it. For a compatible bearer-token endpoint, set `OPTIMUS_PROVIDER=custom`, `OPTIMUS_SHARED_BASE_URL=https://your-provider.example/v1` and `OPTIMUS_MODEL`. Replace the example with the provider's trusted HTTPS base. The server appends `/chat/completions`. The base must not contain credentials, a query string or a fragment. Different authentication schemes, proprietary payloads and model-specific restrictions can require another adapter. Availability and charges depend on the provider.

For opt-in screenshot guidance, set `OPTIMUS_VISION_MODEL` to a model with image input on the same provider. The shared image route stays off when this field is empty. Screenshots require visitor approval.

## Cost controls and operations

- The default limits are 6 requests per IP per minute, 30 total per minute, 5 in flight and 150 per UTC day **per server process**. `OPTIMUS_PER_MINUTE`, `OPTIMUS_DAILY_LIMIT` and `OPTIMUS_MAX_TOKENS` tune usage. The default maximum is 2,400 output tokens. Short direct answers use a ceiling of 480 tokens, or 960 for recognized reasoning models. Detailed direct answers and research allow 1,600, plans 650 and images 1,500. Reasoning can use 2,400 and a separate requested review up to 2,000. Actual usage depends on input and output. Every ceiling respects a lower owner limit. A public chat request carries at most 18,000 characters. Arithmetic and local tools skip the model.
- Restarts and scaling can reset or multiply these counters. They are not a billing cap. For distributed request limits, configure both `OPTIMUS_REDIS_URL` and `OPTIMUS_REDIS_TOKEN` with a dedicated Upstash Redis REST endpoint and its secret token. An atomic script checks the minute and day counters across instances. It stores short-lived pseudonymous counters only. If configured storage fails, shared model requests stop until it recovers. Use dedicated storage for each deployment environment.
- Shared requests require the same site origin and the public configuration version. Anyone can call a public service, including automated clients. Use provider-side limits and host traffic controls. Provider rejections and quota errors do not trigger a switch to another provider. The app does not persist guest conversations on the server. Questions and recent context are processed by the host and the chosen provider, whose retention policies apply.
- To disable the shared route, set `OPTIMUS_SHARED_ENABLED=0` and redeploy. For a compromised key, revoke it at the provider immediately. Historical deployments can retain their previous variables. Replace the key, redeploy and test.
- The shared route ignores unrelated environment credentials. `GET /api/shared` returns only availability, public model labels and a version. A disabled deployment returns `{"enabled":false}`. HTTP 503 on the status endpoint means the deployment settings need review. A valid status does not verify provider billing, access or model availability.

See [Vercel's environment variable guide](https://vercel.com/docs/environment-variables) and [Upstash REST documentation](https://upstash.com/docs/redis/features/restapi).

## Keeping requests small

Simple arithmetic, decimal percentage calculations such as `12.5% of 19.99`, task lists and local preference lookups can run without a model. In shared chat, short standalone questions can use just the last exchange plus the current request. Follow-ups and complex questions retain more history within the existing input limits. The model is instructed to check units and assumptions and to flag missing evidence. Deep think can still use a second request. For current facts, approve a search and inspect the dated citations.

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
| Hosted web app | A browser timer checks every 12 seconds while the tab is able to run. State stays in this origin’s browser storage. Background throttling, sleep and closing the tab can delay checks. Preview URLs have separate storage. |

The two editions do not sync. A missed recurring run catches up once on restart. A time without a date means the next occurrence in the scheduler’s local time zone. Reminders and goal notes stay local unless you share them. Approved research queries go to the built-in public sources. Routines never receive chat or search API keys. Browser notifications are optional, need an open tab, and show a generic notice. This is not a dependable wake-up alarm.

For visual guidance, use a configured shared vision model, select a specific installed Ollama vision model on the PC or choose a cloud preset with image input. Qwen3 0.6B text mode cannot inspect images. Cloud analysis transmits the reviewed frame and question through the app server to the selected provider. Browser capture and microphone support vary. Screenshots are not kept in chat history. Local commands, saved notes and routine results are separate from encrypted chat transfer.


## Start on Windows

1. Install [Node.js](https://nodejs.org/) 22 or newer. Extract the entire source ZIP.
2. Double-click **Start-OPTIMUS-Chat.cmd** at the project root. Leave the terminal open. If the tab does not appear, open [OPTIMUS on this computer](http://127.0.0.1:8787/).
3. Try **Daily briefing** or ask “What is the latest Node.js version?” and review the search query. These work without a model. For ordinary conversation, connect one of the engines below. The loopback launcher starts on Ollama by default. When host variables are set locally, choose Shared AI in Settings to test the route.

On macOS or Linux run `node web/local.mjs` from the project root. The core app starts without installing packages. To calculate sunrise and sunset locally or run the full tests, run `npm ci --ignore-scripts --prefix web` from the project root first. The server listens only on 127.0.0.1. Keep the same address and browser profile to see previous chats. To move a chat between origins use **Transfer chat**. When the app is hosted, open it on a phone and choose the browser’s Install app or Add to Home Screen option if available. Use your profile at the bottom of the sidebar to set your name.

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
| [Anthropic](https://platform.claude.com/) | claude-haiku-4-5 |
| [DeepSeek](https://platform.deepseek.com/) | deepseek-flash |
| [xAI](https://console.x.ai/) | grok-4.7 |
| [Mistral](https://console.mistral.ai/api-keys/) | mistral-small-latest |
| [Vercel AI Gateway](https://vercel.com/ai-gateway) | google/gemini-2.5-flash-lite |

OpenRouter’s [free router](https://openrouter.ai/docs/guides/routing/routers/free-models-router) selects an available free model. Availability, limits, privacy and credits depend on the provider. Keep the model field empty for the preset or enter a supported chat model ID. There is no automatic cross-provider fallback. Gateway’s optional adaptive setting can try Flash and fall back to Flash Lite on some provider errors.

For another bearer-token Chat Completions API, set an operator-controlled HTTPS base (including its API version) before starting the local server. In PowerShell, replace the example address below with the service’s actual endpoint.

```powershell
$env:OPTIMUS_BASE_URL = "https://example.org/v1"
node web/local.mjs
```

Select **Custom** and enter that service’s key and model ID. Confirm the hostname in Settings. The server appends /chat/completions. Providers requiring a different protocol, headers, or payment may not work. There is no bundled cloud credential. Paste credentials only into trusted copies of this app. A reload clears active keys. The model ID and provider preference persist.

### Option 3 · Browser model

Choose **In browser** on a supported WebGPU device. It loads a third-party WebLLM runtime and the selected Qwen3 model. The 0.6B option uses a smaller download. The 4B model requires several GB. For isolation, reload between WebGPU and key-based use. The full browser model and voice services require compatible hardware and browser support.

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

### Local dates and live answers

Try “Sunset in Balrampur, Uttar Pradesh on 31 December 2026” in Auto. Review the query and select **Search**. These lookups work without a model key or a search key and skip model synthesis.

- A city name goes to [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api). Check the returned place and time zone. Include the state or country for towns with the same name. The app does not request device location.
- [Astronomy Engine](https://github.com/cosinekitty/astronomy) calculates sunrise and sunset for the selected local date, rounded to a minute at the city centre. If the package is unavailable, OPTIMUS checks the [U.S. Naval Observatory](https://aa.usno.navy.mil/data/RS_OneDay) with the city coordinates, date and UTC offset. Hills, buildings and atmospheric conditions can affect your view. Use a written month or YYYY-MM-DD. Numeric day-first dates with a four-digit year also work.
- Local time uses the server clock and the city's time zone. “Today” and “tomorrow” use the date there, including around midnight.
- [MET Norway](https://api.met.no/weatherapi/locationforecast/2.0/documentation) provides weather forecasts. The app checks units, feed age and time coverage. [Frankfurter](https://frankfurter.dev/) supplies dated daily currency reference rates. For example, try “25 USD to INR”.
- If a city, date or reading cannot be verified, the app asks for clarification or reports the gap. Live scores, security prices and ticket availability need dedicated feeds. Current searches reject unrelated or stale articles. Explicit requests for research papers can still use academic sources.

Research uses the approved query and selected excerpts. Coverage and numeric and quotation checks can reject an unsupported generated summary. In that case OPTIMUS returns excerpts. A valid quote does not establish that a conclusion follows from it. A review by the same model can still miss an error.

## Privacy and limitations

- Local tools run in this browser. History, tasks and saved preferences use ordinary unencrypted browser storage. Anyone with access to the profile could read them. Use a separate browser profile on shared computers. Chats are limited to the 30 most recent saved conversations.
- The service worker stores the static interface for offline reopening. It does not cache API requests, uploaded files, credentials or downloaded model weights. Browsers may evict cached data. Offline local tools still work when the shell is available. Search and cloud answers require internet. Ollama requires the local launcher.
- Model and search keys travel through the app server to the selected provider. A model receives recent conversation context. Saved preferences are excluded unless enabled under Memory. With that setting on, up to six preferences are included with ordinary prompts. Answers may repeat their contents. Local commands and file turns are excluded from regular history, transfer, and search follow-ups. Filtering cannot catch every possible secret.
- Attach UTF-8 text, code, Markdown, CSV or JSON up to 500 KB. File questions use up to four passages and turn off search. Review excerpts before cloud processing. Files never become search queries.
- Use Transfer chat for an encrypted copy of up to 100 shareable messages. Remember the passphrase. The ordinary JSON export is plain text. Tasks, timers and saved preferences do not sync.
- The model cannot execute arbitrary commands, access a camera, operate accounts, or send messages. Tasks are checklist items. Use the optional browser guide for supported page actions. Keep previous native installers separate. This version upgrades the shared web app and PC launcher.

## Verification

Run these checks from the `web` folder with Node.js 22 or newer. The Python browser tests require Playwright with Chromium. Set `CHROME_BIN` if you need to specify the browser executable.

| Check | Command | What it covers |
| --- | --- | --- |
| Web tests | `npm test` | Routing, public and personal model controls, research, file handling, routines, transfer, offline files and the browser guide link |
| Shared access and workspace controls | `python shared_browser_test.py` | Starts a temporary server on port 8787. Leave the port free. Uses a simulated provider. |
| Local browser workflows | Start `node local.mjs` separately. Run `python browser_test.py`, `python companion_browser_test.py` and `python routines_browser_test.py`. | Local tasks, consent, model selection, scheduling and screen guidance with test data |
| Public research | `node smoke.mjs https://optimus-chat.vercel.app` | Sends seven fixed public queries. Without a URL the script uses the local launcher. |

See the [3.2 web and native release checks](../docs/INTELLIGENCE.md#release-checks). Manrope is distributed under [the SIL Open Font License](public/manrope-license.txt).

## 3.2.1 API and release notes

The v3.2.1 endpoints keep their existing paths. `GET /api/shared` returns availability and, when enabled, the provider label, model and configuration version. Set `OPTIMUS_REASONING_MODEL` only when your provider offers a second model you want to use for reasoning, research, review and model-generated plans. Direct replies and file questions use the default model. Choose model prices with your provider. The router does not retrieve prices. Keep model secrets in server settings.

Send a same-origin `POST /api/shared` with the returned version in `X-Optimus-Shared`, a kind of `chat`, a mode and an array of user and assistant messages. Refresh configuration after a revision change. Respect HTTP 429 and avoid automatic retries. Check research excerpts against the original sources. Matching sentences with different figures now retain both citations for review.

### Web API v1

[Read the OpenAPI document](https://optimus-chat.vercel.app/api/v1) or run the local launcher and request `GET /api/v1`. The four versioned routes use the same handlers as the existing web and native clients. Local automation and Ollama stay outside the public contract.

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/v1/shared` | GET, POST | Check availability or request a server-selected model. The owner key stays on the server. |
| `/api/v1/chat` | POST | Chat with a personal provider and an explicit bearer token. |
| `/api/v1/vision` | POST | Analyze a selected image with a compatible model. |
| `/api/v1/research` | POST | Send an approved public question. Use at most one personal search key. |

The research worker can share simultaneous requests for the exact public questions “latest Python version” and “latest Node.js version”. Each process caches a result for up to 60 seconds when a publisher supplies a version and the returned sources agree. Keys, arbitrary questions, model replies and files never enter this cache. Web chat makes no automatic retries after a connection error.

### Work across devices

1. Use **Transfer chat** to save an encrypted copy. Move the file privately and enter the passphrase on the other device.
2. **Import copy** opens a separate conversation. For a returning copy, **Continue this chat from a copy** checks that the open conversation is an exact, complete prefix. Review the number of new messages before confirming. A conflict, truncation or skipped private turn can require a separate import.
3. Imported and local model turns stay out of subsequent cloud context. Older history without an engine marker gets the same protection. Preferences that you explicitly enable for cloud use are separate. Under **Settings**, open **Local shortcuts and chat privacy** to clear chats for this browser. Other tabs, downloads and other devices retain their copies.

Try `/day`, “mera din plan karo”, “आज की योजना बनाओ” or “میرے دن کا منصوبہ بناؤ” for a suggested schedule from local tasks. Use `/recall topic` to find saved preferences or `/tasks Read; Practise; Review` to preview a checklist. Only approved tasks are added. These shortcuts work with the cached interface and do not require a language model.

### Roadmap

- Measure answer correctness on reviewed multilingual questions using a configured provider. Intent tests currently assess routing only.
- Validate wake, voice, recovery, battery and long offline sessions on Windows and physical Android hardware.
- Establish a stable signing identity before enabling in-place native upgrades. Keep encrypted backups separate from the device.
