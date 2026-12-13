# OPTIMUS Chat 2.0

Live: https://optimus-chat.vercel.app. The production app is deployed from the committed web files; Vercel Git auto-deploy requires connecting the GitHub login in Vercel. The original notebook deployment is separate.

A conversational interface separate from the original offline automation assistant. Browser mode downloads Qwen3 4B through WebLLM and needs a compatible WebGPU adapter. Cloud mode uses a user-supplied Vercel AI Gateway key (Gemini 2.5 Flash Lite); no shared server credential, no automatic paid requests. Local mode uses Ollama, Qwen3 4B and a loopback-only Node.js server.

## Local Windows
Install Node.js 22 and Ollama; launch Ollama; run `ollama pull qwen3:4b`; double-click `Start-OPTIMUS-Chat.cmd` or run `node web/local.mjs`. Open http://127.0.0.1:8787, choose Local PC (Ollama) in settings, and send a message. Keep the terminal open. If the page opens too early, refresh.

## Vercel
Deploy the web directory as the project root (Other framework, public output). Browser inference requires a compatible GPU and a multi-GB model download. Cloud key is kept only in page memory and sent to the same-origin API, then AI Gateway. Chat history is saved unencrypted in browser localStorage; do not use shared computers for private chats. Cloud mode uses nonstreamed replies; browser mode streams tokens. No live search, account integration, desktop automation, or cloud chat sync in this release. Local server only supports the Ollama endpoint; use the Vercel deployment for cloud mode.

## Tests
From web: `npm test` (mocked provider; does not verify real inference). `node --check public/app.js`. Test both real engines manually before claiming inference is verified.
