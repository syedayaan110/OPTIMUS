# OPTIMUS AI for Windows

[Release and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v0.6.0-preview1) · [Source for this release](https://github.com/syedayaan110/OPTIMUS/tree/windows-v0.6.0-preview1/app) · [Windows test log](https://github.com/syedayaan110/OPTIMUS/actions/runs/50279143212)

For [OPTIMUS 3.2](https://optimus-chat.vercel.app), open the web app or use the [Node.js launcher](../web/README.md#start-on-windows). The downloads below install the standalone Windows 0.6 preview.

Choose one installer for a 64-bit Intel or AMD laptop running Windows 10 or 11. Each includes a language model and CPU runtime. Use the app without Python, Ollama, a GPU, an account or an API key.

| Windows download | Pick it when | Suggested free space before downloading |
|---|---|---|
| [4B · 1.93 GB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-4B-x64.exe) | You want the same Qwen3-4B model as Android for explanations, short code questions and drafts. | 6 GB |
| [Mini · 535 MB](https://github.com/syedayaan110/OPTIMUS/releases/download/windows-v0.6.0-preview1/OPTIMUS-AI-0.6-Windows-Mini-x64.exe) | You have a slow connection or limited memory. Qwen2.5-0.5B is smaller and can make more mistakes. | 2 GB |

**On an 8 GB laptop**, try Mini first if you usually keep other apps open. For 4B, close large browser sessions and games before starting. The model loads for each request so it releases memory between replies. Timing depends on the CPU, storage and available memory.

## Install and check

1. Download one EXE. The source ZIP and tar files are for developers. This public preview is unsigned. Compare your download with the SHA-256 below. A matching hash checks file integrity. The publisher remains unverified. Keep Windows protections enabled. If installation is blocked, stop and use the [browser demo](https://optimus-ayaan.vercel.app/) for sample tasks.
2. Open the installer and select **Install**. The app installs for your account and opens automatically. Next time, use **Start → OPTIMUS AI** or the desktop shortcut.
3. Disconnect from Wi-Fi and try “What is 2 + 2? Reply with just the digit.” Check for **4**. Press **Enter** to send or **Shift + Enter** for another line. **Stop** cancels the current reply.
4. For persistent records, choose **Private notebook**. Create a unique passphrase of 12 or more characters. There is no reset service. On **Today**, enter `task Revise Python && expense 45 tea`, select **Review**, check the proposed entries and choose **Run plan**. Lock and reopen to verify both entries.
5. Choose **Activity → Save backup** before changing editions. Both installers share an app location and notebook profile. Close the app before switching. Uninstall from Windows Settings. The notebook profile stays under `%LOCALAPPDATA%\Ayaan\OptimusWindows05`. Keep a verified encrypted backup before removing any app data.

![Offline chat home screen with model, notebook, voice controls and prompt examples](windows-chat.png)

The image shows the earlier 0.5 interface with the 4B label. Real generation ran separately on the installed Windows application.

## Research and transfer

With a connection, type **latest Python version** and check the review prompt. **Stay offline** keeps the question on this computer. **Search** shares the reviewed question with the OPTIMUS service, which contacts public sources. The source buttons offer to open the original pages in your browser. The existing notebook research and voice tools remain available.

**Transfer chat** saves the latest exchange as a separate encrypted file. Use a unique passphrase of 12 or more characters. Send the file privately and import it on the other device. An import replaces the current temporary chat. Keep notebook backups separate.

## Privacy and troubleshooting

- **Chat** uses two short previous exchanges. Choose New chat or open the notebook to clear the temporary conversation. Model replies can be wrong. A reply cannot run commands, change the notebook or send email.
- **Saved data** lives in the encrypted notebook. Use **Ask locally** to search it. Private network pairing is experimental and requires a user-started session. The Python workspace and the hosted demos have independent storage.
- **Optional online features** ask for confirmation before sending a topic. No commercial provider credentials are bundled.
- **Missing runtime** — use Microsoft's official [.NET Framework 4.8](https://dotnet.microsoft.com/download/dotnet-framework/net48), [Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) or [Visual C++ x64 redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist) if required. The app uses installed Windows speech packs for voice. Text chat works without a microphone.
- **Slow answers** — close large applications, use a short question or switch to Mini. No Ollama downloads are necessary.

## Verify the file

In your download folder, run the following optional PowerShell check. Compare the result for your file with its row below.

```powershell
Get-FileHash .\OPTIMUS-AI-0.6-Windows-*-x64.exe -Algorithm SHA256 | Format-List Path, Hash
```

```text
b3bf4afd6cde478dac3d405511fcc6108a1c5d103ae0fd0a848590a11e70e34c  OPTIMUS-AI-0.6-Windows-Mini-x64.exe
d90270af8862ea1dd83218db97f86f46d911a6b7d14de599654dce639942519b  OPTIMUS-AI-0.6-Windows-4B-x64.exe
```

Both installers were built and tested on a clean Windows Server 2025 runner. The tests checked installed files, the Start shortcut, launching the EXE, local arithmetic in the actual application form, cancellation, saving and unlocking two notebook entries and uninstalling. Actual Windows 10 and 11 laptop performance, speech quality, wireless pairing and battery drain remain unverified.
