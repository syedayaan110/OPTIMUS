Choose **one** installer below for a 64-bit Intel or AMD PC with Windows 10 or 11.

| Download | Best for | Free space to start |
|---|---|---|
| OPTIMUS-AI-0.6-Windows-4B-x64.exe | Qwen3-4B, the same model as the Android preview. Close large applications on 8 GB laptops. | 6 GB recommended |
| OPTIMUS-AI-0.6-Windows-Mini-x64.exe | Qwen2.5-0.5B for smaller downloads and lower memory use. Expect more mistakes. | 2 GB recommended |

1. Compare the download with SHA256SUMS.txt. This preview has no Windows publisher signature. Keep Windows protections enabled. If installation is blocked, stop and use the browser demo.
2. Open the installer and select **Install**. It installs for your Windows account and opens OPTIMUS AI. You can reopen it from Start or the desktop. No Python, Ollama, sign-in, separate weights or API key is needed for local chat.
3. Ask “What is 2 + 2? Reply with just the digit.” The local CPU loads the model for each request. Windows needs .NET Framework 4.8, [Microsoft WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) and the [Visual C++ x64 runtime](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist). Use Microsoft’s installers if missing.
4. Choose **Private notebook** to store tasks, expenses, notes and cards. Use a unique passphrase of at least 12 characters. There is no password reset. Back up from **Activity** before changing editions. Both use one installation and profile. Uninstall through Windows Settings. The encrypted notebook profile is retained.

Chat is temporary and uses two short local exchanges. Verify answers. Voice needs installed Windows languages and a microphone for dictation. Research sends a reviewed topic to public services. Local network pairing is experimental. No automatic desktop control is enabled. The Android installation, browser demo and Python workspace are separate.

These are public test builds. CI exercises both installers on Windows Server 2025 including an offline calculation, cancellation, an encrypted notebook and removal. Real laptop performance and voice quality need testing.

**Research** asks before sharing a topic with the OPTIMUS web service and its public sources. Try “latest Python version”. Check the links before relying on an answer. The offline model does not browse or receive the source text. Use the [web workspace](https://optimus-chat.vercel.app/) for documents and model-assisted comparisons.

**Transfer chat** encrypts the last completed exchange into an .optimus file. Use a unique passphrase of at least 12 characters. Move the file privately, then import it with that passphrase in the web workspace or another 0.6 app. Import only your own files. Native imports resume the last exchange in temporary chat. This manual transfer is separate from notebook pairing.
