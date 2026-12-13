# OPTIMUS · Android 0.5 and Windows 0.4 device trial

Use a disposable notebook and a trusted private network. This build adds a mobile language model, wake phrases and live notebook transfer. It is an engineering preview. Keep the existing Windows desktop-control project separate.

## Start here

| Device | Setup | Quick check |
|---|---|---|
| Redmi Note 10S | Back up the previous notebook first. Use the signed preview APK on a 64-bit Android installation, Android 9 or later. Budget about 8 GB free for installation and first use. Open the package through the normal Android installer. | Turn on airplane mode. Open **OPTIMUS AI**, ask “What is the capital of India?” and check that the answer appears without an AI server. The first attempt extracts the model. |
| Windows x64 | Choose the full installer for offline chat, or Lite for notebook and sync. Requires WebView2 and .NET Framework 4.8. The full build requires Visual C++ x64 runtime. Use the standard installer prompts. | Turn Wi-Fi off. Open Ask and choose Offline chat on the full build. On either build, save a task, close, reopen and verify it. |

No Python or API subscription is needed for these features. The Windows installer is unsigned and the APK has a preview certificate. If a device or administrator blocks installation, keep its protections enabled. A change of Android signing key can prevent updating in place. Verify a recoverable encrypted backup before considering any uninstall. There is no password reset.

### Memory or conversation

1. Choose **Private notebook** on Android. Create a notebook with a unique passphrase of 12 or more characters. Avoid putting credentials, OTPs or personal financial details into prompts.
2. Open Today. Enter `task Revise Python && expense 45 tea && prepare my week`. Review and confirm the three steps.
3. **Ask locally** reads saved entries. **Offline chat** writes free-form replies with a small language model using the current question and at most one previous exchange. It has no file, calendar, payment or browser access. Opening another tab clears conversational context.
4. **Research** asks you to review the exact query before looking up Wikipedia excerpts and Crossref publication links. It does not silently browse your notebook. **AI server** is a separate, optional HTTPS integration. No hosted account or vendor key is included.

### Live sync

1. Export encrypted backups from **Activity** on Windows and **Stats** on Android. Confirm both devices hold only your own data. Use a private home network or personal hotspot. Shared hostel networks can isolate clients or expose the listener to other residents.
2. Connect both devices to the same network. Unlock both notebooks. On Windows choose **Activity → Start pairing**. Pick the laptop's address on the same Wi-Fi adapter as the phone, then **Share and merge entries**. Windows may ask about network access. Only use a trusted private network. Do not forward a port on your router.
3. On Android choose **Stats → Live sync**. Enter the laptop address and the 32-character session key shown on the laptop. This key differs from your notebook passphrase. Treat it as a secret. Select **Pair and merge notebooks**. The desktop hides the key after exchange.
4. Create a task on one device and a note on the other. Keep both awake and unlocked, wait roughly 12–30 seconds and reopen the tab. Check for duplicates. Disconnect Wi-Fi, check off a task, reconnect before the idle lock and confirm that the change propagates.
5. **Stop sharing** on Windows closes its port. **Disconnect** on Android ends retries. Locking a notebook ends its side of the session. If the phone keeps retrying after the laptop locks, disconnect on the phone. Stop and restart pairing on both sides for a fresh key.

**What transfers** · Notes, tasks, expenses, drafts, habits, cards and removal markers. The sync channel never invokes a command from another device. Personal training labels, audit logs, passphrases, voice, inference context and gateway credentials stay local. A received merge clears the previous undo to prevent reverting somebody else's work.

**Conflict behaviour** · Each new edit increments the entry revision. A random tie-breaker selects a consistent winner for equal revisions. A deletion marker beats an older copy. There is no conflict history. Distinct records with similar text keep separate IDs. Backups created by older versions may contain edits without revision metadata. Check them manually before pairing. Forget and undo can propagate removals. Removal markers use space until a future compaction policy exists.

**Privacy** · Each unlocked session generates a new 128-bit random pairing key. Only the current private IPv4 address listens on TCP 38764. AES-GCM encrypts and authenticates the snapshot. The return message includes both the server challenge and request nonce in its authenticated context. An observer can still see approximate traffic size, timing and IP addresses. The first pairing depends on a private display and manual key transfer. There is no independently audited protocol, persistent device registration, forward secrecy within a session, public relay or remote revocation. Do not deploy it on an untrusted network.

### Hands-free

- On Android open **Ask**, leave the text field empty, choose **Hands-free**, read the consent screen and allow microphone and notifications only if desired. Tap again if required after a permission prompt. Say **Hey Optimus** clearly, then pause. The listener ends on detection, Stop, expiry or service termination. On an eligible unlocked Ask screen it starts on-device dictation. A locked phone gets a notification. Unlock, then tap Dictate. Nothing executes from a wake phrase.
- The Android listener is a user-started foreground microphone service. Its maximum session is 30 minutes. Say **Stop listening**, press **Stop** in the notification or use Stop in Ask. Re-arm after a wake. Android 12 or later and an installed offline recognizer are required for follow-up dictation. The English wake model is separate. Use Read aloud with an installed offline voice.
- On Windows choose an installed English speech locale in **Ask**, then **Hands-free**. Say **Hey Optimus**, pause, then dictate. The transcript stays editable. Say **Stop listening** during the wake phase or click Stop. Leaving Ask, locking or closing the app stops recognition.
- Spoken words are a convenience, never proof of identity. Noise, media playback, accents, battery management and resource pressure can affect detection. Use a visible Stop control when accuracy matters. The preview does not listen after reboot or bypass your lock screen.

## What holds it back

| Symptom | Cause | Next engineering test |
|---|---|---|
| Answers can sound confident and still be wrong | The Android model is a 4B quantization and Windows bundles a 0.5B model. Both have limited context and no live knowledge. | Give it 50 questions with known answers and 20 with missing evidence. Measure unsupported claims and correct abstentions. |
| It forgets a long conversation | Chat is temporary. Only explicit saved records persist. | Add selected-note retrieval with source links and editable retention settings. Test deletion from the search index. |
| Hands-free can miss speech or wake by accident | A small English grammar recognizer handles wake words. Dictation depends on available OS speech packs. | Test 30 wake attempts per condition in quiet, fan noise and nearby speech. Count false activations over two hours with no wake requests. |
| It cannot finish arbitrary jobs | The notebook command parser only supports its registered operations. The chat model cannot call tools. | Pilot a deadline-to-study-plan workflow with a calendar draft, explicit approval and result verification. |
| Sync pauses when apps lock | Keys live in memory for the current session. Operating systems restrict background work. | Test interruption, link loss, stale replicas and restore before considering permanent pairing or a background relay. |
| The phone may get warm or slow down | Local generation uses CPU, memory and storage. Wake listening also needs CPU time. | Measure cold start, first token, peak RAM, 30-minute battery change and temperature on the actual Redmi. |
| It cannot learn a whole business automatically | User corrections train category suggestions. The language model weights stay fixed. | Collect reviewed examples, reserve a holdout set and reject a new router if performance drops. |
