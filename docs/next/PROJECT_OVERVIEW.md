# OPTIMUS · 0.5 development workspace

**Optimized Personal Thinking Intelligence and Multitasking Utility System**

I’m Syed Mohammad Ayaan Hasan, a Computer Science student specialising in AI and Machine Learning at Integral University, Lucknow. My goal is to get everyday work done with fewer steps while keeping control over each change. A missed stop or an unverified source matters as much as a correct answer.

[Try the public notebook](https://optimus-ayaan.vercel.app/) · [Review it](https://github.com/syedayaan110/OPTIMUS/issues/2) · [Download this branch as source](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/next/local-intelligence.zip)

![Local OPTIMUS workspace with a source citation, mode selector and hardware status](workspace.webp)

## Try it locally

1. Download the branch, extract the whole folder and install 64-bit Python 3.14. Windows users can keep older or newer Python installations alongside it.
2. In Windows open **Open-OPTIMUS.cmd**. On Linux run **sh Open-OPTIMUS.sh**. The launchers ask before creating a virtual environment and downloading model weights. They are development helpers. Windows execution has not been verified here. [Manual Windows setup](INSTALLATION_WINDOWS.md) · [Manual Linux setup](INSTALLATION_LINUX.md)
3. Keep the terminal open. Type the session token from that terminal only into the local workspace at 127.0.0.1. Do not enter it on the public demo or share it. The session ends when the backend stops.
4. Under **Private sources**, save the fictional sentence “The algorithms class starts at 11 am in room 12.” Select **Deep Research** and ask “When is the algorithms class?” Check that the passage matches. If the model is installed, enable **Ask Qwen to select quotes**. **Search web** stays off unless explicitly requested.
5. Choose **Commands** and preview `task Revise Python && expense 45 tea && prepare my week`. Read the proposed changes and choose **Run this plan**. Try `total expenses`, then `undo`. Use Fast, Standard or Deep Thinking for advisory local generation. No model answer is a command.
6. For optional speech and image recognition, use [the field trial](FIELD_TRIAL.md). The new service’s speech recogniser is English only. The separate older Windows tray uses multilingual Whisper. Android retains its own [native preview](INSTALLATION_ANDROID.md).

## Evidence and scope

[Current status and remaining work for 44–45](REQUIREMENTS.md) · [Pre-change findings](REVIEW_44_45.md) · [Developer workflows](WORKFLOWS.md) · [Repeat the checks](VALIDATION.md) · [Linux package](PACKAGE.md)

For a fresh test vault start with `python -m backend --workspace academic --offline --no-capture --open`. Cancel a first review, run a second, then check its receipt. End session revokes the token. Close the service with Ctrl+C. See the [project and recovery rules](API_DOCUMENTATION.md).

| Area | Reading |
|---|---|
| Starting point | [Audit](EXISTING_SYSTEM_AUDIT.md) · [Baseline](BASELINE_TEST_REPORT.md) · [Technical debt](TECHNICAL_DEBT.md) · [Migration](MIGRATION_PLAN.md) |
| System design | [Architecture](ARCHITECTURE.md) · [API](API_DOCUMENTATION.md) · [Memory](MEMORY_ARCHITECTURE.md) · [Research](DEEP_RESEARCH.md) |
| Models and hardware | [Model card](MODEL_DOCUMENTATION.md) · [Hardware](HARDWARE_GUIDE.md) · [Data review](DATASET_AUDIT.md) · [Measurements](PERFORMANCE_REPORT.md) |
| Execution | [Agent boundaries](AGENT_SYSTEM.md) · [Automation security](AUTOMATION_SECURITY.md) · [Privacy](PRIVACY_POLICY.md) · [Security review](SECURITY_REPORT.md) |
| Delivery | [Tests](TEST_REPORT.md) · [Release checklist](RELEASE_CHECKLIST.md) · [Roadmap](ROADMAP.md) · [Changes](CHANGELOG.md) |

For this workspace, I wanted to be able to review a change before saving it. A transaction groups the approved changes, so an error can roll back the whole batch. The project also tests commands in multiple languages and keeps the public demos separate from actions on personal data.

The workspace uses pretrained models and third-party tools, including Qwen, llama.cpp, Vosk, Whisper and Tesseract. MASSIVE supplies multilingual evaluation data. The project does not train a foundation model from scratch.
