# Baseline before the next local engine

13 December 2026 · Linux x86-64 test environment, temporary vaults and sample data. These are repeatability checks. No physical Windows or Android device was connected.

| Check | Outcome | Scope |
|---|---|---|
| Design gate | Passed | Python 3.12, tests/gate0.py |
| Portable suite on Python 3.12.16 | 18 passed, 1 skipped | 20/20 scripted outcomes including 3 refusals. Warm median 0.55 ms. |
| Same suite on Python 3.14.10 | 18 passed, 1 skipped | 20/20 scripted outcomes including 3 refusals. Warm median 0.63 ms. |
| Desktop notebook engine | Passed | 1,000 entries, 125 batches, 200 invalid plans rejected. Median 2.62 ms, p95 9.66 ms excluding UI, storage and encryption. |
| Browser | Passed | Disposable preview on Chromium at 360, 390, 820 and 1344 px. Local vault UI at 360 and 920 px. |
| Classifier | 7,903/8,853 (89.269%) | Reran the pinned MASSIVE split through Node and Java, zero different predictions. Training was not repeated. |
| Voice decision | Wake 3/5, stop 4/5, 0/40 unrelated activations | FFmpeg flite, Vosk 0.3.45, extracted 0.4 wake model, WakeDecision.java. These are the development voices. |
| Backup | Passed | app/checks/interop.sh. The decrypted contents survived import and return. |
| Research | 7 gateway tests and formatter passed | Fixtures only, no end-to-end source verification. |

## Reproduce

Run the [Python guide](../reviewer-guide.md), [browser checks](../../demo/README.md), [app checks](../../app/README.md#source-and-checks) and [classifier replay](../../app/training/README.md). The replay used Node 24, Java 21, ECJ 3.39 and org.json 20250517. Run the synthetic wake fixture against the Vosk small English US 0.15 model, then pass its emitted JSONL to WakeTest.

The Windows-only Chromium test skipped on Linux. The historical 44.6 seconds until the first Android token was **not** reproduced here. Physical wake accuracy, device sync, battery use, installer behaviour, offline native reliability and real-world task completion remain unmeasured. There is no evidence for a speedup on either target laptop.
