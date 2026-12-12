# Reviewer guide

A short verification path for the local text assistant. Do not enter private notes, credentials or real spending records during a review.

## Recorded verification

On 12 December 2026 (UTC), [GitHub Actions run 49017802358](https://github.com/syedayaan110/OPTIMUS/actions/runs/49017802358) tested commit `3f5ca58113678e1c4d82e8f3d9104fee88f18f92` on Ubuntu with Python 3.11.

- 17 unittest cases: 16 passed and 1 skipped (Windows Chromium device test).
- 20/20 scripted outcomes, including three expected refusals. These are subcases, not 20 additional independent tests.
- Compilation and dependency installation succeeded.

See [current CI](https://github.com/syedayaan110/OPTIMUS/actions/workflows/ci.yml) for later revisions.

## Reproduce the portable suite

Use Python 3.11 in a fresh virtual environment from the repository root.

```bash
python -m pip install -r requirements.txt "playwright>=1.48,<2"
python -m unittest -v tests.test_brain tests.test_entry
```

On Linux, with Tkinter available, also run:

```bash
python -m unittest -v tests.test_desktop
```

The portable reader fixture can use the HTML fallback; browser installation and physical desktop checks are separate.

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

## Code review map

| Question | Start here |
| --- | --- |
| How are actions authorized and rolled back? | [core](../optimus/core.py), [actions](../optimus/actions.py) |
| How are private records stored? | [store](../optimus/store.py), [threat model](threat-model.md) |
| How does model routing work? | [router](../optimus/router.py), [entry tests](../tests/test_entry.py) |
| What happens when execution must stop? | [desktop supervisor](../desktop/supervisor.py), [desktop tests](../tests/test_desktop.py) |

## Outstanding acceptance

The [Windows device gate](../evidence/device-gate-status.txt) remains pending. Portable CI does not verify microphone quality, real global hotkeys, device RAM, live desktop behavior, or Android pairing. Android is not implemented on this branch. See the [architecture](architecture.md) and [threat model](threat-model.md) before expanding permissions.
