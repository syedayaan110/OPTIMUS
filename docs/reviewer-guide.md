# Reviewer guide

[Open OPTIMUS](https://optimus-chat.vercel.app) · [Historical notebook](https://optimus-ayaan.vercel.app/) · [Share your review](https://github.com/syedayaan110/OPTIMUS/issues/2) · [File a bug](https://github.com/syedayaan110/OPTIMUS/issues/new?template=bug_report.yml)

I’m looking for tasks that make sense to you but surprise the assistant. Please use fictional data. GitHub comments are public.

## In a browser, without installing anything

In [Chat 3.2](https://optimus-chat.vercel.app), try these checks in a fresh browser profile. Use fictional details. Only the last check requires access to a language model.

| Try | Expected result |
| --- | --- |
| Type `17 times 9` | The local calculator returns 153. |
| Ask for the latest Node.js version and cancel the search | The query preview lets you stop the lookup before sending. |
| Repeat and choose **Search** | Check the version against the linked sources, or inspect the explanation if evidence is unavailable. |
| Type `Add task: read chapter five`, then `Brief me` | Your task appears here. A second, separate browser profile starts with its own list. |
| When **Shared AI** is available, ask for a two-sentence summary of recursion | The host provides the model. No visitor credential is needed. A quota or service error may prevent a reply. |

The following **Review plan** and **Undo** checks use the [historical notebook demo](https://optimus-ayaan.vercel.app/). The demo resets on refresh.

| Try | Expected result |
|---|---|
| Start with a fresh tab and choose **Review plan** | Three proposed steps, two open tasks and ₹0 spent |
| Choose **Cancel**, then review again and choose **Run plan** | The weekly plan includes Revise Python, with three open tasks and ₹45 spent |
| Choose **How much have I spent?** and then **Undo** | A ₹45 answer, followed by a return to two open tasks and ₹0 |
| Enter `task Never saved && expense -1 wrong` in Command and review | The whole batch is rejected. The task list stays unchanged. |
| Run **Try Hinglish**, then refresh | One task and ₹25 are added. Refresh restores the sample. |

I’d like to hear the first command you tried without reading the examples. Include your browser, the result you expected and what you saw. [Read the browser checks](https://github.com/syedayaan110/OPTIMUS/tree/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/demo) or [review the separate device experiments](https://github.com/syedayaan110/OPTIMUS/blob/1fb165c2b2ce718ae0a60b563b84d1eddc7f04e5/app/VERIFICATION.md).

## Local Python edition

The following checks use a different store from the disposable website. They test persistence after restarting the local assistant.

## Follow the failed write

Run [the disposable demo](../scripts/demo.py) with `python -m scripts.demo` after installing requirements. Compare your output with the [recorded session](../evidence/offline-demo.txt).

| Step | Task count | Total | Reason |
|---|---:|---:|---|
| Preview | 0 | ₹0 | Preview shows a proposed change |
| Save a task and tea | 1 | ₹45 | Both changes commit together |
| Add lunch and finish missing task 57 | 1 | ₹45 | The failed batch leaves the previous state intact |
| Reopen | 1 | ₹45 | The committed state survives a restart |
| Undo | 0 | ₹0 | The previous successful batch is reversed |

A [separate test](../tests/test_brain.py) simulates an audit write error after the state and undo record have been written. It checks that both records roll back when the transaction fails. This covers a later failure than a missing task during planning or execution.

The [local regression run](../evidence/portable-regression.txt) passed 18 of 19 tests on Linux. The skipped test needs Chromium on Windows. The 20 scripted command outcomes are subcases. Timing covers warm local commands only.

## Recorded verification

The [3.2 run](https://github.com/syedayaan110/OPTIMUS/actions/runs/52309852685) passed both portable and web jobs. The web suite passed all 86 tests. [The release report](INTELLIGENCE.md#release-checks) records live research results separately from the simulated provider tests. For a local replay, follow the [web verification instructions](../web/README.md#verification).

On 12 December 2026 (UTC), [GitHub Actions run 49017802358](https://github.com/syedayaan110/OPTIMUS/actions/runs/49017802358) tested commit `3f5ca58113678e1c4d82e8f3d9104fee88f18f92` on Ubuntu with Python 3.11.

- 17 unittest cases: 16 passed and 1 skipped (Windows Chromium device test).
- 20/20 scripted outcomes, including three expected refusals. These are subcases, not 20 additional independent tests.
- Compilation and dependency installation succeeded.

See [current CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml) for later revisions.

## Reproduce the portable suite

Use Python 3.11 in a fresh virtual environment from the repository root.

```bash
python -m pip install -r requirements.txt "playwright>=1.48,<2"
python -m unittest -v tests.test_brain tests.test_entry tests.test_chat_input
```

On Linux, with Tkinter available, also run:

```bash
python -m unittest -v tests.test_desktop
```

The portable reader fixture can use the HTML fallback. Browser installation and physical desktop checks are separate.

## Try a disposable text session

```bash
python -m optimus --home ./review-vault
```

Use a disposable folder and a throwaway passphrase if prompted. Never reuse a real vault. Enter the commands one at a time:

| Command | Expected behavior |
| --- | --- |
| `task Review Python && expense 45 tea` | One successful transaction |
| `list tasks` | Shows the new task |
| `undo` | Restores the prior state |
| `list tasks` | The task is absent |
| `task Should roll back && finish 57` | Rejects missing task; no partial write |
| `list tasks` | The failed transaction did not add a task |
| `exit` | Closes the assistant |

Compare with [regression cases](../tests/test_brain.py). These are expected outcomes, not a new physical-device test.

## Test the installed previews

1. Use a clean test profile or save an encrypted notebook backup. Pick one [Windows installer](WINDOWS_APP.md) or the [Android APK](ANDROID_APP.md). Verify the download against the release checksum.
2. Disconnect from the network. Ask a short question in quick chat. Then choose **Open workspace → On device** and try another question. Stop a longer reply and confirm that a new request works.
3. Reconnect. Ask about the latest Python release. Review the proposed query and choose **Search**. Open the source and compare its release date with the answer.
4. If **Shared AI** appears, test it separately with a fictional prompt. A search or local model reply alone cannot confirm the shared provider. Keep notebook records out of the workspace.

The [Windows run](https://github.com/syedayaan110/OPTIMUS/actions/runs/52468653161), [Android emulator run](https://github.com/syedayaan110/OPTIMUS/actions/runs/52468653123) and [interoperability tests](https://github.com/syedayaan110/OPTIMUS/actions/runs/52468653138) cover separate parts of the release. Record the device, OS, build, available memory and elapsed time for a physical trial.

## Code review map

| Question | Start here |
| --- | --- |
| Where does a shared request go? | [Public route](../web/api/shared.js), [server settings and usage limits](../web/shared.js), [provider adapters](../web/upstream.js) |
| What did the visitor test cover? | [Browser test](../web/shared_browser_test.py) and [shared model tests](../web/shared.test.mjs) |
| Where does search evidence come from? | [Research route](../web/api/research.js) and [readers](../web/retrieval.js) |
| How are actions authorized and rolled back? | [core](../optimus/core.py), [actions](../optimus/actions.py) |
| How are private records stored? | [store](../optimus/store.py), [threat model](threat-model.md) |
| How does model routing work? | [router](../optimus/router.py), [entry tests](../tests/test_entry.py) |
| What happens when execution must stop? | [desktop supervisor](../desktop/supervisor.py), [desktop tests](../tests/test_desktop.py) |

## Outstanding acceptance

The [Windows device gate](../evidence/device-gate-status.txt) remains pending. Portable CI does not verify microphone quality, real global hotkeys, device RAM, live desktop behavior, or Android pairing. The experimental Android notebook has its own storage and test plan. See the [architecture](architecture.md) and [threat model](threat-model.md) before expanding permissions.
