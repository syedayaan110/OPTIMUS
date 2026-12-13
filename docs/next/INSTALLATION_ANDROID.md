# Android

The [separate Chat 2.0 page](https://optimus-chat.vercel.app/) is also accessible in a browser. It can require a compatible WebGPU device and a large download or a provider key. Its history is stored in plaintext in that browser. Keep private notes out of the public apps. The local Python service is loopback-only and cannot be paired by entering your laptop address.

For the public preview, open [the notebook](https://optimus-ayaan.vercel.app/) in your browser. Test the sample before entering your own text. A refresh clears it.

The [native source](../../app/README.md#build-android-on-linux) is the earlier 0.4 Java edition. It has a separate encrypted notebook, Android foreground wake controls and opt-in private network sessions. It has not been upgraded to Qwen3-4B. A 4B desktop test says little about a phone’s responsiveness. The older model failed an emulator conversation trial.

No production APK is offered. If you have the original preview package, verify its [hash](EXISTING_SYSTEM_AUDIT.md) before following the [device test](../../app/DEVICES.md). Preserve backups. Do not remove an earlier installation to bypass a signing-key conflict. Keep Android protection and OEM permission prompts enabled. The OS may stop a listener, especially after locking the screen. No accessibility service, call logs, SMS collection or universal app control are required by the public demo.
