# OPTIMUS documentation

[Open OPTIMUS](https://optimus-chat.vercel.app) · [Project overview](../README.md) · [Previous full guide](../README-previous.md)

## Start here

**[Beginner walkthrough](BEGINNER_GUIDE.md)** — no prior project knowledge required. Includes example commands, expected outputs, setup and troubleshooting.

| Need | Reference |
| --- | --- |
| Install the Windows desktop preview | [4B and Mini downloads, setup and verification](WINDOWS_APP.md) |
| Run Python edition | [Windows setup](../README.md#quick-start-on-windows) |
| Try rollback and undo | [Reviewer guide](reviewer-guide.md) · [Demo source](../scripts/demo.py) |
| Inspect routing, search, file handling and test evidence | [Intelligence audit](INTELLIGENCE.md) |
| Try Chat 3.2 | [First search and model selection](BEGINNER_GUIDE.md#6-chat-32) · [Web guide](../web/README.md) |
| Host shared AI | [Provider setup](../web/README.md#enable-shared-chat-for-all-visitors) · [Usage limits](../web/README.md#cost-controls-and-operations) |
| Schedule check-ins or get screen help | [Examples](../web/README.md#try-the-new-features) · [Tab guide](../browser-guide/README.md) |
| Install Android preview | [Android install and verification](ANDROID_APP.md) |
| Review system design | [Architecture](architecture.md) |
| Review privacy and safety | [Threat model](threat-model.md) |
| Inspect tests | [Test directory](../tests/) · [CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml) |
| Inspect device status | [Windows device gate](../evidence/device-gate-status.txt) |
| Review draft local intelligence build | [Draft PR](https://github.com/syedayaan110/OPTIMUS/pull/4) |

## Source map

- [optimus/](../optimus/) — local command routing, actions and encrypted state.
- [desktop/](../desktop/) — desktop integrations.
- [web/](../web/) contains the interface, cloud and shared routes, research tools and local launcher.
- [browser-guide/](../browser-guide/) contains the optional extension for Chrome and Edge.
- [scripts/](../scripts/) — setup, demonstration and checks.
- [evidence/](../evidence/) — recorded evidence; not a guarantee of performance on other hardware.

Use the current main-branch guides for setup. Historical material and development branches are retained separately.
