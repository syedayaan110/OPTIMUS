# Install OPTIMUS AI on Android

[**Download OPTIMUS AI for Android · 1.94 GB**](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.5.0-preview1/OPTIMUS-AI-0.5-Android.apk) · [Release and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.5.0-preview1) · [Build and test log](https://github.com/syedayaan110/OPTIMUS/actions/runs/49148644993)

This public preview bundles the model and runs on the phone. No PC, account, API key or separate model download is required for text chat. The APK has a one-time preview signature. Keep your old installation, and export any notebook before changing builds.

## Before installation

- Use a 64-bit ARM or x86 Android device on Android 9 or newer. An ARM64 build is included for phones such as the Redmi Note 10S. A physical Redmi trial is still pending.
- Start with about 8 GB free. The download, installed APK and first extraction together can occupy about 5.8 GB before temporary space and Android overhead. Plan for 6 GB RAM or more, close large apps and use Wi-Fi to download.
- Download `OPTIMUS-AI-0.5-Android.apk` directly. On the release page, pick the APK under **Assets**. The source archives are for developers. Open the file from Downloads, check the app name and follow Android’s install prompt. Keep Play Protect enabled. If installation is blocked by your device or administrator, stop.
- Open **OPTIMUS AI**. Send a short question such as “What is 17 times 9?” with airplane mode on. The first question extracts and checks the bundled 1.89 GB model. Keep the app in front. The expected answer is 153. **Stop** ends the request and **New chat** clears the conversation.

## Save a task

1. Select **Private notebook**. Set a unique passphrase of at least 12 characters. Keep the passphrase safe because there is no reset service.
2. In **Today**, type `task Revise Python && expense 45 tea && prepare my week`. Tap **Review**, read the proposed steps, then choose **Run plan**. Check the task and ₹45 entry. **Undo last change** reverses one change before you lock.
3. **Ask locally** searches your saved entries. **Offline chat** uses the question and up to one prior exchange. It has no access to private entries or other apps. A generated sentence cannot send a message or change a record.
4. Use **Stats → Save encrypted backup**. Keep a separate copy and the original passphrase. **Restore encrypted backup** is available before creating a new notebook. This preview uses a separate app ID and a one-time signing key. Future previews may need separate installation. Uninstalling can erase private app data.

## Optional connections and microphone

**Research** asks for approval before sending a topic for online lookup. **AI server** is optional and requires a separate endpoint. **Live sync** is an experimental, manually paired notebook session. The Python desktop assistant and the public browser demo are separate systems.

**Dictate** requires microphone permission and an on-device speech recognizer on Android 12 or later. **Read aloud** needs a matching offline voice. Install the relevant language resources on the device. English wake detection is bundled. **Ask → Hands-free** starts a visible listening session for up to 30 minutes. An OEM battery manager can end it sooner. The [device trial](../../app/DEVICES.md) covers these tests.

## Build and checks

| Item | Result |
|---|---|
| Release | 0.5.0-preview1 · `in.ayaan.optimus.full05` · 1,940,179,279 bytes |
| SHA-256 of public APK | `0851278bfc35190f832b7fab46bb56ba6b35c15c7a29a028b6ac96d943ab54bc` |
| Preview certificate SHA-256 | `269d6190253ae63bc2fe59e7913aac3cd56dbd0fc5809fdca7fc31af02bde4eb` |
| Runtime | [Qwen3-4B Q3_K_S](https://huggingface.co/unsloth/Qwen3-4B-GGUF) through llama.cpp b13171. Native ARM64 and x86_64 CPU libraries. |
| Package checks | APK signature, alignment, declared permissions, native classes, both CPU architectures, model hash and attribution files. |
| Android 12 x86_64 emulator | Installed the signed APK. With Wi-Fi and mobile data off, the app displayed 4 for two plus two after 40.9 seconds, including initial preparation. Stopped a second request, created a disposable notebook, locked and reopened it, visited Ask and Today. |
| Host tests | Arithmetic, simple Python, model cancellation, encrypted notebook and synthetic English wake audio. Urdu and Hinglish replies were unreliable. |
| Remaining tests | Real phones including Redmi Note 10S, microphone quality, battery use, low memory, private sync, restore after a different signer and repeated inference. |

The emulator timing is a single cold start on a hosted runner. It cannot predict phone latency or overall answer quality. The model can confidently give wrong answers. Use short prompts and check facts. If extraction fails, check storage. If generation stops under memory pressure, close other apps and try a shorter question. Notebook commands can run without loading the large model.

To verify the APK on Windows, run `Get-FileHash .\OPTIMUS-AI-0.5-Android.apk -Algorithm SHA256` in the download folder and compare the output to the table. On Linux use `sha256sum OPTIMUS-AI-0.5-Android.apk`. See the [Android build instructions](../../app/README.md#build-android-on-linux) and [packaging workflow](../../.github/workflows/android-full.yml) to reproduce the checks with a separate test key.
