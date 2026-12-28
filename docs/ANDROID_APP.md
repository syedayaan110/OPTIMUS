# OPTIMUS for Android · 0.6 preview

[APK](https://github.com/syedayaan110/OPTIMUS/releases/download/android-v0.6.0-preview1/OPTIMUS-AI-0.6-Android.apk) · [Release and checksum](https://github.com/syedayaan110/OPTIMUS/releases/tag/android-v0.6.0-preview1) · [Source](https://github.com/syedayaan110/OPTIMUS/tree/android-v0.6.0-preview1/app/android) · [Build and emulator log](https://github.com/syedayaan110/OPTIMUS/actions/runs/50279988016)

## Before installing

- Use Android 9 or above with 64-bit ARM or x86 support. The APK includes Qwen3 4B and a CPU runtime. Aim for 8 GB of free storage before download and at least 6 GB RAM. Performance depends on available memory and thermal throttling. There is no device-specific guarantee.
- Keep the previous preview installed. In the previous app open **Private notebook → Stats → Save encrypted backup**. Store a copy privately and retain its passphrase. The new build uses package `in.ayaan.optimus.full06` and a separate preview signing certificate. Do not assume Android will carry your data over.
- For browser access without installing the APK, open [OPTIMUS 3.2](https://optimus-chat.vercel.app) in a browser. Its [shared model](../web/README.md) and browser history are independent of this Android preview.

The published 0.6 preview is 1,940,183,375 bytes. Its SHA-256 is

~~~text
03c95ef7e196ae747f9c3f66cdd0bbb389f50ee1aae31427d8b0be9bea46e554
~~~

## First launch

1. Download **OPTIMUS-AI-0.6-Android.apk** from the release. Check the SHA-256 against **SHA256SUMS.txt**. On Windows you can run `Get-FileHash .\OPTIMUS-AI-0.6-Android.apk -Algorithm SHA256` from the download folder.
2. Open the APK in Downloads. Read the installation prompts. Keep Play Protect enabled. If installation is blocked, stop and use the web app.
3. Open OPTIMUS AI. Enter **What is 2 + 2? Reply with just the digit.** Keep the app in front while it checks and extracts the 1.89 GB model. The first response can take a minute or more. Use **Stop** if necessary.
4. Open **Private notebook**. If restoring a backup, choose **Restore encrypted backup** before creating a notebook. Check several records, close and reopen the notebook, then make a fresh backup. There is no passphrase reset service.
5. To research a public topic, ask **latest Python version** or tap **Research**. Review the text. **Search** sends that question to the shared service. **Stay offline** sends it only to the on-device model. Check the linked evidence. General chat and private records are separate.

## Move an exchange

After an answer, choose **Transfer chat → Export**. Set a unique passphrase of at least 12 characters. Save the encrypted .optimus file and move it privately. On the receiving device choose **Transfer chat → Import** and enter the same passphrase. On the web, type the passphrase before selecting the import file. Native apps resume the last exchange. Imported text can be incomplete, so check it before relying on a follow-up. Opening the Android file picker can clear the current temporary chat.

## Pair notebooks with Windows

This experimental feature merges entries and deletions. Both devices need to be unlocked on a trusted private Wi-Fi network. Make encrypted backups first. Avoid public networks and guest networks with client isolation.

1. On Windows choose **Private notebook → Activity → Start pairing**. Select your private address, then **Share and merge entries**.
2. On Android choose **Private notebook → Stats → Live sync**. Enter the laptop address and session key from its screen. Choose **Pair and merge notebooks**.
3. Use one disposable note to check that a change appears on the other device. Reopen the tab to refresh. Choose **Disconnect** or lock the notebook when finished. Keep the pairing key private.

The web app never joins this local network session. Device-specific examples and logs stay on the originating device. Local Wi-Fi pairing does not provide remote cloud backup.

## Known limits

The Android 12 x86_64 emulator covers launch, local inference, cancellation, the notebook, transfer cryptography and a separate online research call. Physical Redmi hardware, microphone and wake behaviour, long-running battery use, Windows pairing over real Wi-Fi and OEM installation behaviour still need device testing. Voice features depend on the Android speech service. Permission for the microphone is optional.
