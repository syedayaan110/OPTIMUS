**3.3.0 preview** · Choose **Open workspace** for the animated assistant. Pin important conversations, rename chats, read tables and copy code. Turn on **Reduce motion** in chat options for a quieter screen.

Try `/day` to plan focus blocks, `/tasks Read notes; Test my code` for a checklist, `/recall` to find saved preferences or `12.5% of 480` for an exact calculation. These run on your device. Review the checklist before saving. Export important workspace conversations separately from notebook backups.

**Download OPTIMUS-AI-3.3.0-Android.apk** from Assets below. The single file includes Qwen3-4B (Unsloth Q3_K_S), llama.cpp and the English Vosk wake model. Offline chat works without a subscription, server, account, API key or laptop.

**Updating from an earlier preview** · This is a side-by-side install. In the old private notebook, open **Activity → Save encrypted backup**. Install 3.3.0, then choose **Private notebook → Restore encrypted backup** before creating a notebook. Use the old passphrase and verify your records. Keep the old app until you have checked the copy. Update Android System WebView for the workspace. Opening it clears temporary quick chat.

1. Use a 64-bit ARM or x86 Android 9+ device. Allow roughly 8 GB free before downloading. 6 GB RAM or more is recommended. Older phones may respond slowly or run out of memory.
2. Open the APK from Downloads. Review Android’s prompts and keep Play Protect enabled. If your device blocks the installation, stop. The two source archives are for developers.
3. Open OPTIMUS 3.3.0, type a short question and tap **Send**. Stay on screen during the first 1.89 GB extraction and integrity check. Try “What is 17 times 9?” in airplane mode.
4. For persistent tasks, notes, spending and study cards, open **Private notebook** and create a passphrase of at least 12 characters. Keep a separate encrypted backup. Lost passphrases cannot be recovered.

**Privacy and limits.** Quick chat uses two short local exchanges and does not automatically save to the notebook. Model replies can be wrong, particularly in Urdu and Hinglish. Check important answers. Dictation and read-aloud depend on Android's installed speech services. Microphone access is optional. Wake listening is experimental, user-started and limited to 30 minutes. Online research needs confirmation. Peer sync is experimental. The model has no authority to run desktop commands, operate other apps or send messages.

**Public test build.** Automated checks cover package integrity and an x86_64 emulator. Physical devices, voice quality, sustained battery use and vendor-specific installation restrictions still need testing. This is a separate app (in.ayaan.optimus.full330) with a one-time preview signing certificate. Keep earlier installs and their data. A later build may require a separate installation and manual restore. Export before uninstalling. SHA256SUMS.txt contains the download checksum.

## Open workspace

Choose **Open workspace** on the first screen. The app includes a separate 3.3 workspace with the model selector, Deep think, reviewed web search, text file analysis, daily briefings, tasks, memory, focus timer, plans and scheduled research. Routines run while the workspace is open and check missed runs on return. **Screen guide** accepts a chosen screenshot when a compatible vision model is configured. It cannot operate other apps.

- **On device** uses the installed model. No extra weights or API key are needed. Short prompts work best. Deep think tries to check a draft with a second request. Longer inputs can exceed local limits.
- **Shared AI** appears when the operator has configured a working provider on the server. Opening the workspace checks availability. Look at the selected model before sending. On first use the shared model is selected if available.
- **Cloud · my own key** supports nine provider presets. Requests and a personal key go via the OPTIMUS service to your chosen provider. Keys stay in session memory. Providers may charge per call. No shared secret is distributed with this app.
- **Quick chat** on the first screen stays separate. Workspace history, tasks and routines are stored locally outside the encrypted private notebook. Avoid sensitive data. Notebook backups exclude workspace history. Use **Transfer chat** for an encrypted exchange.

**Transfer chat** encrypts the last completed exchange into an .optimus file. Use a unique passphrase of at least 12 characters. Move the file privately, then import it with that passphrase in the web workspace or a compatible app. Import only your own files. Native imports resume the last exchange in temporary chat. This manual transfer is separate from notebook pairing.
