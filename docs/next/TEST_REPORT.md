# Test record · 13 December 2026

## Result by gate

| Gate | Outcome | What was checked |
|---|---|---|
| A · Existing system | Complete for accessible source, archives and static package review | [Baseline](BASELINE_TEST_REPORT.md), [binary hashes](EXISTING_SYSTEM_AUDIT.md), [candidate data](DATASET_AUDIT.md). No real user vault was opened. |
| B · Architecture | Reviewed | [API and process boundaries](ARCHITECTURE.md) preserve deterministic writes, independent device stores and an isolated demo. |
| C · Foundation | Passed on Linux | Interactive launcher, localhost binding, token rotation, origin rejection, encrypted reopen, audit minimization, undo after rollback, stop latch and rate limiting. |
| D · CPU engine | Passed in this test environment | Verified GGUF and CPU runtime. Five fast checks, separate Standard and Thinking checks, eight prior turns, JSON task proposal, interruption after the first output chunk and recovery. The JSON did not invoke any action. [Measurements](PERFORMANCE_REPORT.md). |
| E · Local search and research | Portable checks passed, scope limited | Tested TXT, Markdown, HTML, CSV, PDF, DOCX and XLSX fixtures. Document version checks, duplicate rejection, encrypted reopen, explicit removal, offline search, exact-query consent and filtering of invented quotations passed. |
| F · Perception | Experimental, device gate open | Synthetic voice and OCR worked with errors. Browser media controls were tested using simulated devices. No physical microphone, camera, screen sharing or Windows tray acceptance. |
| G–M · Wider integration and release | Not cleared | No new grant of device control, no production signing, deployment of a private backend or new binary release. |

## Reproduce

Use an isolated Python 3.14 environment with requirements-local.txt. Install Playwright separately for the browser checks.

```sh
python -m pip install "playwright>=1.48,<2"
python -m playwright install chromium
python tests/gate0.py
python -m unittest discover -s tests
python -m scripts.check_workspace
python demo/test_public.py
```

The branch suite ran 35 tests on Linux. **34 passed and the Windows-only browser test skipped.** One of the tests includes 20/20 scripted outcomes, with three expected refusals. The warm rule median was 0.80 ms on that run. It excludes vault unlock, model startup and browser time. Do not add the 20 subcases to the independent test count.

The [model probe](MODEL_DOCUMENTATION.md) uses separately installed weights. In a real temporary vault the research model selected the exact sentence about an algorithms class and the application verified that sentence against the document. The server reported 31 generated tokens at 5.973 tokens/s for that selection, with a separate 9.414 s startup before the request. A two-token follow-up had a first visible output at 14.024 s including the longer system prompt. Short output rates are unstable. The live public query “photosynthesis” returned three encyclopedia snippets and three DOI leads via an explicitly enabled test proxy. This checks connectivity, not scientific correctness.

## Where it failed

- Vosk transcribed “four” as “for” on a generated English utterance. The 50-clip synthetic wake fixture accepted 3/5 wakes and 4/5 stops, with no unrelated accepted activation in 40 clips. Manual Stop remains essential.
- OCR on a screenshot recovered the large question but misread small labels such as Qwen. Review before copying.
- Previous full Android chat timed out in the emulator. Neither that emulator observation nor Linux performance predicts a Redmi’s speed.
- No measurements for native Windows RAM, real background noise, GPU, lock-screen behaviour or Android battery drain. The Python test client emits a deprecation warning about its HTTPX integration. The current pinned environment passed.

[Physical acceptance procedure](FIELD_TRIAL.md) · [Release checklist](RELEASE_CHECKLIST.md)

### 44–45 integrity checkpoint

On Linux x64 with Python 3.14.10, the unchanged baseline passed 34 tests, skipped one Windows-only test and passed 20 command subtests. The first change passed 12 tests and 25 subtests with `python -m pytest -q tests/test_integrity.py tests/test_brain.py`. Cases include a legacy audit row, new encrypted checkpoint, rollback, reordered or missing records, altered bytes and missing key metadata.

### Reviewed actions and projects

The revised Python 3.14.10 suite passed 46 tests and 25 subtests with one Windows skip on Debian 13 x64. New checks in tests/test_reviews.py exercise concurrent duplicate approvals, stale and forged submissions, rollback during Stop, restart, cancellation, expiry, workspace separation, denied network and capture, metadata-only receipts, changed vault identity and revocation despite throttling. The browser flow in scripts/check_workspace.py passed both 1240 and 360 pixel viewports in headless Chromium 140, including both display controls, cancellation, receipt lookup, simulated camera stop and session end. The build includes a Linux font fallback after the browser environment failed to render its default system font. See [command timing](PERFORMANCE_REPORT.md).
