**3.3.0 preview** · Choose **Open workspace** for the animated assistant. Pin important conversations, rename chats, read tables and copy code. Turn on **Reduce motion** in chat options for a quieter screen.

Try `/day` to plan focus blocks, `/tasks Read notes; Test my code` for a checklist, `/recall` to find saved preferences or `12.5% of 480` for an exact calculation. These run on your device. Review the checklist before saving. Export important workspace conversations separately from notebook backups.

Choose **one** installer below for a 64-bit Intel or AMD PC with Windows 10 or 11.

| Download | Best for | Free space to start |
|---|---|---|
| OPTIMUS-AI-3.3.0-Windows-4B-x64.exe | Qwen3-4B, the same model as the Android preview. Close large applications on 8 GB laptops. | 6 GB recommended |
| OPTIMUS-AI-3.3.0-Windows-Mini-x64.exe | Qwen2.5-0.5B for smaller downloads and lower memory use. Expect more mistakes. | 2 GB recommended |

**Updating from an earlier preview** · First open **Private notebook → Activity → Save backup**, close OPTIMUS and run one installer. Both editions use the existing installation and notebook location. Close the workspace window to return to quick chat.

1. Compare the download with SHA256SUMS.txt. This preview has no Windows publisher signature. Keep Windows protections enabled. If installation is blocked, stop and use the browser demo.
2. Open the installer and select **Install**. It installs for your Windows account and opens OPTIMUS AI. You can reopen it from Start or the desktop. No Python, Ollama, sign-in, separate weights or API key is needed for local chat.
3. Ask “What is 2 + 2? Reply with just the digit.” The local CPU loads the model for each request. Windows needs .NET Framework 4.8, [Microsoft WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) and the [Visual C++ x64 runtime](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist). Use Microsoft’s installers if missing.
4. Choose **Private notebook** to store tasks, expenses, notes and cards. Use a unique passphrase of at least 12 characters. There is no password reset. Back up from **Activity** before changing editions. Both use one installation and profile. Uninstall through Windows Settings. The encrypted notebook profile is retained.

Quick chat is temporary and uses two short local exchanges. Verify answers. Voice needs installed Windows languages and a microphone for dictation. Research sends a reviewed topic to public services. Local network pairing is experimental. No automatic desktop control is enabled. The Android installation, browser demo and Python workspace are separate.

These are public test builds. CI exercises both installers on Windows Server 2025 including an offline calculation, cancellation, an encrypted notebook and removal. Real laptop performance and voice quality need testing.

## Open workspace

Choose **Open workspace** on the first screen. The app includes a separate 3.3 workspace with the model selector, Deep think, reviewed web search, text file analysis, daily briefings, tasks, memory, focus timer, plans and scheduled research. Routines run while the workspace is open and check missed runs on return. **Screen guide** accepts a chosen screenshot when a compatible vision model is configured. It cannot operate other apps.

- **On device** uses the installed model. No extra weights or API key are needed. Short prompts work best. Deep think tries to check a draft with a second request. Longer inputs can exceed local limits.
- **Shared AI** appears when the operator has configured a working provider on the server. Opening the workspace checks availability. Look at the selected model before sending. On first use the shared model is selected if available.
- **Cloud · my own key** supports nine provider presets. Requests and a personal key go via the OPTIMUS service to your chosen provider. Keys stay in session memory. Providers may charge per call. No shared secret is distributed with this app.
- **Quick chat** on the first screen stays separate. Workspace history, tasks and routines are stored locally outside the encrypted private notebook. Avoid sensitive data. Notebook backups exclude workspace history. Use **Transfer chat** for an encrypted exchange.

**Transfer chat** encrypts the last completed exchange into an .optimus file. Use a unique passphrase of at least 12 characters. Move the file privately, then import it with that passphrase in the web workspace or a compatible app. Import only your own files. Native imports resume the last exchange in temporary chat. This manual transfer is separate from notebook pairing.
