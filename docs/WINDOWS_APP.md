# OPTIMUS AI for Windows · 3.2.1 preview

[Release and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v3.2.1-preview1) · [Source for this release](https://github.com/syedayaan110/OPTIMUS/tree/windows-v3.2.1-preview1/app) · [Windows test log](https://github.com/syedayaan110/OPTIMUS/actions/runs/52633452454)

The packaged client supports its bundled model and personal keys. Check [shared availability](https://optimus-chat.vercel.app/api/shared) before choosing a hosted model. The optional NVIDIA Free integration requires a consent dialog available only in the [web app](https://optimus-chat.vercel.app/).

**Upgrading from 3.2 or 0.6** · Open **Private notebook → Activity → Save backup**, save the encrypted file and close the app. Run one installer. The Windows profile and notebook location are unchanged. Verify your entries before deleting any backups.

Choose one installer for a 64-bit Intel or AMD laptop running Windows 10 or 11. Each includes a language model and CPU runtime. Use the app without Python, Ollama, a GPU, an account or an API key.

| Windows download | Pick it when | Suggested free space before downloading |
|---|---|---|
| [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v3.2.1-preview1/OPTIMUS-AI-3.2.1-Windows-4B-x64.exe) | You want the same Qwen3-4B model as Android for explanations, short code questions and drafts. | 6 GB |
| [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v3.2.1-preview1/OPTIMUS-AI-3.2.1-Windows-Mini-x64.exe) | You have a slow connection or limited memory. Qwen2.5-0.5B is smaller and can make more mistakes. | 2 GB |

**On an 8 GB laptop**, try Mini first if you usually keep other apps open. For 4B, close large browser sessions and games before starting. The model loads for each request so it releases memory between replies. Timing depends on the CPU, storage and available memory.

## Install and check

1. Download one EXE. The source ZIP and tar files are for developers. This public preview is unsigned. Compare your download with the SHA-256 below. A matching hash checks file integrity. The publisher remains unverified. Keep Windows protections enabled. If installation is blocked, stop and use the [browser demo](https://optimus-ayaan.vercel.app/) for sample tasks.
2. Open the installer and select **Install**. The app installs for your account and opens automatically. Next time, use **Start → OPTIMUS AI** or the desktop shortcut.
3. Disconnect from Wi-Fi and try “What is 2 + 2? Reply with just the digit.” Check for **4**. Press **Enter** to send or **Shift + Enter** for another line. **Stop** cancels the current reply.
4. For persistent records, choose **Private notebook**. Create a unique passphrase of 12 or more characters. There is no reset service. On **Today**, enter `task Revise Python && expense 45 tea`, select **Review**, check the proposed entries and choose **Run plan**. Lock and reopen to verify both entries.
5. Choose **Activity → Save backup** before changing editions. Both installers share an app location and notebook profile. Close the app before switching. Uninstall from Windows Settings. The notebook profile stays under `%LOCALAPPDATA%\Ayaan\OptimusWindows05`. Keep a verified encrypted backup before removing any app data.

## Use the 3.2 workspace

Choose **Open workspace** on the first screen. Quick chat still works offline. The workspace adds file analysis, task planning, memory, daily briefings and scheduled research. It has its own local history outside the encrypted notebook. Notebook backups exclude this history.

1. Check the model name before you send a message. Select **On device** to use the model already installed. Keep requests short. If you exceed its context limit, shorten the question or select a larger cloud model.
2. If the host enables [Shared AI](../web/README.md#enable-shared-chat-for-all-visitors), it appears automatically and is selected on first use. Cloud chat sends your request and recent context to the chosen provider through OPTIMUS. **Cloud · my own key** accepts a supported personal key for the session. No provider key is bundled.
3. Use **Deep think** for a draft and review. The review can take a second model call. If it fails, check the first-pass label. For current facts choose **Web search**, review the query, and verify the linked sources.
4. For **Screen guide**, choose a screenshot, cover any private details and approve it only if you trust the selected vision provider. Screen guidance requires a compatible cloud vision model. It cannot control the device.
5. Keep the workspace open for **Routines**. It checks missed runs when you return. To run scheduled research with the window closed on a PC, use the [Node.js launcher](../web/README.md#start-on-windows) and leave its server running.

![The packaged desktop workspace with Mini selected, web search and Deep think](workspace-desktop.png)

The screenshot shows the packaged interface in a desktop-sized browser test. Close the workspace window to return to quick chat.

## Research and transfer

With a connection, type **latest Python version** and check the review prompt. **Stay offline** keeps the question on this computer. **Search** shares the reviewed question with the OPTIMUS service, which contacts public sources. The source buttons offer to open the original pages in your browser. The existing notebook research and voice tools remain available.

**Transfer chat** saves the latest exchange as a separate encrypted file. Use a unique passphrase of 12 or more characters. Send the file privately and import it on the other device. An import replaces the current temporary chat. Keep notebook backups separate.

## Privacy and troubleshooting

- **Quick chat** uses two short previous exchanges. Choose New chat or open the notebook to clear the temporary conversation. Model replies can be wrong. A reply cannot run commands, change the notebook or send email.
- **Notebook data** lives in the encrypted notebook. Use **Ask locally** to search it. Private network pairing is experimental and requires a user-started session. The Python workspace and the hosted demos have independent storage.
- **Web search** asks for confirmation before sending a topic. No commercial provider credentials are bundled.
- **Missing runtime** — use Microsoft's official [.NET Framework 4.8](https://dotnet.microsoft.com/download/dotnet-framework/net48), [Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) or [Visual C++ x64 redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist) if required. The app uses installed Windows speech packs for voice. Text chat works without a microphone.
- **Slow answers** — close large applications, use a short question or switch to Mini. No Ollama downloads are necessary.

## Verify the file

In your download folder, run the following optional PowerShell check. Compare the result for your file with its row below.

```powershell
Get-FileHash .\OPTIMUS-AI-3.2.1-Windows-*-x64.exe -Algorithm SHA256 | Format-List Path, Hash
```

```text
f4fa0c73c99efc47d9818ef968ac28264327c6f9f4561f6ec6a5d2d2a456b5c7  OPTIMUS-AI-3.2.1-Windows-Mini-x64.exe
d09487fd273f2d0167f9d98199d1aec2f3a1e1cd009c7e4d58ed0571b04efba0  OPTIMUS-AI-3.2.1-Windows-4B-x64.exe
```

Both installers were built and tested on a clean Windows Server 2025 runner. The tests checked installed files, the Start shortcut, launching the EXE, local inference through quick chat and the workspace, routine and Deep think controls, cancellation, saving and unlocking two notebook entries and uninstalling. Actual Windows 10 and 11 laptop performance, speech quality, wireless pairing and battery drain remain unverified.
