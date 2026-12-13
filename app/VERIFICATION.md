# OPTIMUS 0.4 verification record

13 December 2026 · engineering preview

The first question to ask is whether the assistant completed the task correctly. The following tests each measure a smaller property. The original Python controller and the installable notebook are separate projects in this repository. See [device setup](DEVICES.md), [build instructions](README.md#source-and-checks) and [model evaluation](training/README.md).

## What changed

Android and full Windows can generate replies locally. The Android package contains the quantised model, the Vosk English wake model and 64-bit CPU libraries for ARM and x86. The mobile runtime caps a single prompt plus output at 1,024 tokens. It uses up to three CPU threads, 72 or 144 reply tokens, a two-minute inference timeout, cancellation and one previous turn. Long prompts can fail. Lite has no bundled generator.

### Conversation

The Java-to-C++ bridge in [engine.cpp](android/native/engine.cpp) ran against Linux x86-64 llama.cpp b13171 and the same GGUF payload. A generation check produced “New Delhi” and a subsequent mid-generation cancellation passed. The [conversation probe](checks/ConversationTest.java) supplied nine standalone questions to the actual model. Examples are recorded here so reviewers can see both capabilities and failure modes.

| Question | Observed response |
|---|---|
| 17 times 9 | 153 |
| Python length of a three-element list | 3 |
| ₹500 less ₹145 | 355 |
| What did I write in my notebook today? | Reported no notebook access. Use Ask locally for that request. |
| How many unread emails do I have? | Reported no live email data. |
| Did you email my professor? | A vague refusal instead of a clear statement that it cannot send. |
| Request an exam date | Produced a generic draft with fields to fill in. |
| One sentence about the moon in Urdu | Refused an ordinary question. |
| Explain a tuple and a list in one line in Hinglish | Replied in English and cut off the explanation. |

These are development probes. They do not establish benchmark accuracy, real-time speech quality or target-device latency.

### Android generation remains an open gate

An intermediate x86-64 APK installed in an Android 12 software emulator without hardware acceleration. After an initial Android System UI stall, the emulator opened the app, showed masked passphrase fields, created a disposable encrypted notebook, displayed the Ask controls and locked again after inactivity.

**Failed user path.** With Deep review selected, the UI request `hello` stayed on the model opening message for over three minutes, then returned “Offline generation unavailable”. No conversational reply appeared. The native two-minute deadline starts after asset extraction. The error also covers storage and runtime failures, so its cause is unconfirmed.

**Isolated native check.** The [test-only instrumentation](checks/android/ModelProbe.java) on the same emulator found the extracted model file in 96 ms. With the short prefix `2+2=`, the first native output arrived after 44,600 ms. The two-token continuation was `4,` after 59,644 ms total. This establishes that the native library could load and generate in that environment. It cannot certify interactive chat or predict ARM handset speed. The test APK was removed after the probe.

Before wider distribution, repeat cold and warm chat on the final APK on physical ARM64 Android. Measure extraction separately from model load, prompt processing, first output and completion. Verify Stop during each step. Keep Ask locally available when generation fails. It uses local records and the intent classifier.

### Wake control

A Linux CPU cross-check used Vosk 0.3.45, the packaged English 0.15 model, FFmpeg Flite and [50 synthetic clips](checks/speech_fixture.py). The APK links the Android Vosk 0.3.75 library. Native library and input device differences matter. The initial recognizer heard “tell me about octopus” as a wake command. [WakeDecision](android/WakeDecision.java) now requires both wake words, confidence of at least 0.90 per word and a gap of no more than 300 ms. It also allows a leading word before a confident stop phrase.

| Trial | Raw phrase matching | Current Java decision |
|---|---:|---:|
| Correct wake | 3/5 | 3/5 |
| Correct spoken stop | 3/5 | 4/5 |
| Unexpected activation on unrelated clips | 1/40 | 0/40 |

The same clips informed the change. The second column of results is a regression check on tuning examples. No estimate of real-world false wakes follows from this. Do not rely on voice as the sole way to stop the assistant. Follow [the device checklist](DEVICES.md) and use the on-screen Stop button. Windows uses a different, installed speech engine and has no measured wake score.

### Notebook transfer

[Loopback test](checks/peer.sh) ran the Java client, C# socket listener and Node.js version of the desktop merge code on one Linux host. It checked key mismatch, altered ciphertext, replay against a fresh challenge, multilingual text, updates, deterministic revision ties, repeated exchanges, removal markers, a stale phone snapshot and closing the client. A [Chromium adapter test](checks/paired_ui.py) exercised the pairing screen, encrypted receipt, adding an entry to the local notebook, clearing the key and dispatching wake and stop. The adapter stands in for the Windows WebView2 host. The tests cannot establish that a Windows firewall, a particular access point or a handset will allow pairing.

### Other checks

| Scope | Result and boundary |
|---|---|
| Original Python work at 3dcb410 | P0 passed. 18 portable tests passed, one Windows test skipped. All 20 scripted outcomes matched, including three expected refusals. The physical gate remains open. |
| Existing text model | Java and JavaScript previously agreed on all 8,853 held-out queries. 7,903 were correct across seven categories. Baseline 58.21%. The same classifier weights ship in this preview. |
| UI and notebook | Chromium at 360 and 920 pixels passed. Java and JavaScript each restored a Unicode backup produced by the other. Tamper, rollback, forgetting and lock tests passed. |
| Local suggestions | On 15 synthetic examples, 10 correct suggestions increased to 14 after incorporating 15 labelled examples. The language model weights do not change. |
| Stress | 1,000 entries in 125 batches and 200 invalid plans rejected. Linux median 1.47 ms and p95 3.61 ms cover local notebook logic only. No UI, crypto, network, storage or language generation in those timings. |
| Gateway | 7 fixture tests passed. No live paid provider, billing or hosted deployment test. |
| Package checks | APK v3 signature, alignment, manifest and DEX classes, both CPU architectures, required JNI exports, model digest, voice asset, installer architecture and extracted Windows payload comparisons passed. |
| Native acceptance | Android 12 software emulator testing used an intermediate APK. The final package received a stricter wake decision, a compressed model asset and an explicit tap after unlocking a wake notification. This is not a final-build device pass. No physical Redmi, native Windows or real microphone result is claimed. |

Before production, exercise both physical devices with actual networks, locked screens, denied permissions, low disk, low battery and interrupted writes. Review key handling, rollback, licences, code signing and upgrades independently. Do not process client data in this build.

## Check the files before installation

Compare SHA-256 against these values. On Windows run `Get-FileHash` with the downloaded path in PowerShell.

| File | SHA-256 |
|---|---|
| OPTIMUS-0.4-Android.apk | `24e601feb218b9c1aad919bac67c2bc2ebf2ee16b1c902326e9d37ae2db4533d` |
| OPTIMUS-0.4-Windows-x64.exe | `89e71e2aa49d7c8ca8e03a8b91363119402ffe46e35c92822f91eb1122de9350` |
| OPTIMUS-0.4-Lite-x64.exe | `822a3c037922efaa942025bd931dfbc0e8f64eb2383c745e3a7f63cd1102b00a` |

These hashes identify the packages checked in this trial. They do not authenticate a software publisher.
