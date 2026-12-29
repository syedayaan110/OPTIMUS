# Physical device acceptance

Keep the browser demo available during testing. Run the local service only on your own computer. Use a fresh test vault and synthetic data. Record numerical results without posting voices, photos, vaults or tokens.

## Windows private workspace

1. Follow [Windows setup](INSTALLATION_WINDOWS.md). With the local venv active, install `python -m pip install -r requirements-perception.txt` and then `python -m scripts.install_voice`. This explicitly fetches the English Vosk model. OCR also requires the Tesseract executable on PATH with English language data. The local service itself runs without these extras.
2. Use the current terminal’s session token at the printed 127.0.0.1 address. Under **Voice, screen & image input**, deny microphone access once. Check that no capture remains active. Then allow it for one attempt. Dictation ends at 12 seconds. Stop capture should discard the recording. The transcript is review-only.
3. Try “the library opens at four today” in a quiet room and again with normal background speech. Record whether the number survives. Use the separate Windows tray for the multilingual Whisper tests below. Never submit an automatically captured transcript as an action.
4. Open a synthetic page. Share that window for one frame, explicitly choose **Read text from this frame**, verify the system capture indicator turns off and compare the recovered text. Do the same with a printed sample and the camera. Test Stop while the camera is open. Clear the review field and close the session.
5. Measure an initial and a warm model answer. Record RAM before loading and after unloading, time to first visible output and whether manual Stop works during generation. No live account, payment or messaging integration is needed.

## Windows tray

This is a separate Python 3.11 environment. Close the new service and other OPTIMUS processes first to avoid overlapping audio and model use. From the extracted repository root run the following after reviewing the scripts. The optional speech model download is large.

```powershell
.\scripts\Setup.ps1 -Desktop -VoiceModels
.\.venv\Scripts\python.exe -m scripts.device_gate
```

The witness prompts cover DPAPI reopen, tray, hotkeys, voice and idle memory. In this branch use **Hey OPTIMUS** and **Stop listening**. The old wake pair remains opt-in via OPTIMUS_CLASSIC_WAKE=1. Leave it unset for the standard trial. Repeat the wake and stop tests under ordinary noise and with a second microphone if available. Report missed stops separately. The test writes evidence/windows-device.json locally. Do not publish it automatically.

## Android

Use [the native trial guide](../../app/DEVICES.md) with a test copy you already have or a reviewed source build. Verify offline chat, cancel, permissions, disconnect, locked screen and encrypted backup recovery. Do not sideload an unknown package or disable Windows or Android protections. The private Python endpoint is never a phone pairing URL.

## Pass criteria

Require an actual completed Windows receipt, usable English/Hinglish/Urdu transcripts, reliable manual Stop, correct permission revocation and a repeatable phone session. Document noise conditions, observed recognition rates and failures. Any microphone left active after Stop, failed data restore, unconfirmed action or missing signature blocks a public binary release.
