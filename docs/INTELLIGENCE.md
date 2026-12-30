# OPTIMUS intelligence release · 30 December 2026

[Open OPTIMUS](https://optimus-chat.vercel.app) · [Setup](../web/README.md) · [3.2 source](https://github.com/syedayaan110/OPTIMUS/tree/f8f1e38d24d1e3ff7cb107496f49ecff0758ee5d/web) · [Earlier code review](https://github.com/syedayaan110/OPTIMUS/pull/8)

## Web request flow

```mermaid
flowchart TD
    U[Composer] --> R{Intent}
    R --> L[Local commands and calculator]
    R --> P[Review search question]
    R --> H[Filter conversation history]
    P --> Q[Research service]
    Q --> S[Sources and date]
    H --> E{Selected engine}
    E --> D[Browser or local model]
    E --> V[Server quota and provider]
    S --> A[Check citations]
    V --> A
```

[API v1 and transfer instructions](../web/README.md#web-api-v1) cover the web service and encrypted file exchange. There is no automatic account sync. Each client keeps its own preferences. The support checks compare legacy and versioned routes and test two independent visitors against a simulated provider. The hosted check reads public status without spending any owner quota. Run the optional owner check after changing the production key.

For a failed rollout, restore the previous production deployment, check the unversioned discovery route and open a fresh browser session. Confirm local arithmetic and approved search before promoting a replacement. Roll back server settings separately when necessary. Never restore a revoked key.

## 3.2.1 update

[Windows](WINDOWS_APP.md) and [Android](ANDROID_APP.md) have new downloads. The Windows Mini model failed its first arithmetic test. The unchanged rerun passed installed inference and notebook checks on both editions. The Android emulator passed automated checks. Physical-device reliability remains unverified.

The initial free trial was switched off. [Check current availability](https://optimus-chat.vercel.app/api/shared). [The first browser run](https://github.com/syedayaan110/OPTIMUS/actions/runs/52710925125) kept the question local on cancellation, but the approved request failed. Gateway declined the free endpoint for this account. An enabled status confirms configuration only.

In a [fresh Chromium session](https://github.com/syedayaan110/OPTIMUS/actions/runs/52711643999), the calculator returned 153 for 17 × 9. Cancelling sent no search request. Approving the query returned two sources, including the matching official Node.js release link. This run did not verify a hosted model reply.

The [public browser check](../web/live_smoke.py) tests arithmetic and a reviewed Node.js release search while shared chat is off. It checks the displayed version and link against the official source returned by the search. With NVIDIA Free active, it exercises cancellation, verifies the answer to a public question and checks that a reload clears approval. Select **Require an approved NVIDIA Free reply** in [Verify public OPTIMUS](https://github.com/syedayaan110/OPTIMUS/actions/workflows/verify-host.yml) to require that path. Owner models receive a live prompt only when the maintainer explicitly selects **Test the owner model**. The [owner setup](../web/README.md#enable-shared-chat-for-all-visitors) separately verifies a reply before and after updating production. The older measurements below refer to their original releases.

## Audit and release sequence

Chat 3.2 adds a server-configured model for public visitors. When the host enables it, visitors can ask questions without an individual account or key. Chat history remains local to each browser profile. The host’s quota is shared.

The [earlier release](https://github.com/syedayaan110/OPTIMUS/blob/70e4600dafad7f706fe1060a6e2d25d8e35d0769/docs/INTELLIGENCE.md) documented the previous research engine and native tests. The standalone [Windows](WINDOWS_APP.md) and [Android](ANDROID_APP.md) 3.2 previews package the workspace alongside quick chat. They share the hosted endpoints and keep separate local history. The bundled models are unchanged.

| Stage | Implementation and risk | Verification and status |
|---|---|---|
| Request routing | [Intent and context](../web/public/intelligence.js) classify the question before inference. Keyword rules can miss implied recency or misread a phrase. | Direct, complex, multilingual, technical and restricted input tests passed. Use explicit modes to override a poor route. |
| Research | [Endpoint](../web/api/research.js) accepts a single public topic. [Readers](../web/retrieval.js) search published page extracts, academic abstracts, registries, manuals and selected news feeds. Reader limits can miss relevant material. | Tested against live services. The optional Brave adapter used fixtures. Check a numbered link and the retrieved passage. |
| Shared access | [Server settings](../web/shared.js) select a compatible provider and model. The [shared route](../web/api/shared.js) accepts a question or an approved screenshot. Image input requires a separate model setting. | Checked credential handling, model and destination overrides, time windows, concurrency and unavailable quota storage using fixtures. |
| Reasoning | [Deep think](../web/public/app.js) asks the selected model to review a draft. If review fails, the app can show the first answer with a label. | Two calls can cost more. The same model can repeat its first error. |
| Scheduling | [Routines](../web/public/routines.js) support one-time, daily and weekday runs. The PC launcher can check an approved public topic with no tab open. | Browser tests covered reminders, inbox state and progress notes. The local scheduler also delivered a reminder and a public release report without an open browser. |
| Documents | Up to four ranked 700-character passages from a 500 KB UTF-8 file. Content stays out of web search. An explicit confirmation precedes a cloud file question. | Synthetic CSV retrieval and an actual local model answer passed. No guarantee of whole-document coverage. Test tables with a known value. |
| Transfer | [Encrypted chat copies](../web/public/handoff.js) and the native OPT1 readers carry conversation text. Imports require the passphrase and create local context. Keep passwords out of messages. | Wrong password, tampering and private-line exclusion tested. Native imports resume the last exchange. Manual transfer has no automatic conflict reconciliation. |
| Release | Private preview, live source probes, GitHub CI, production deployment and post-deployment checks. Separate Windows and Android jobs exercise native packages before publication. | See the records below. Real-device testing and a broader factual accuracy benchmark remain open. |

## What the answer means

1. The browser handles ordinary arithmetic locally. Open-ended questions go to the selected model with recent context. Shared requests allow up to 12 messages totaling at most 18,000 characters. Native models use their own context limits.
2. Research shows a query preview. The user can cancel or skip search. Public clients post to `https://optimus-chat.vercel.app/api/research`. The loopback launcher runs the same handler locally. Files, notebook records and model credentials stay out of the query. A follow-up may include a prior question in the preview.
3. The server retrieves text from Wikipedia, Crossref or Europe PMC, reads selected pages from approved domains, and can query Python, Node.js, npm and PyPI release data. It can inspect selected official manuals, BBC and Guardian world feeds and their articles, and dated Wikidata office records. Sources vary by query and upstream availability. An abstract is identified as such. A current weather request uses a public city location and the nearest forecast hour from [MET Norway](https://api.met.no/) with attribution under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This is a forecast estimate. Ambiguous city names can resolve incorrectly.
4. The server ranks retrieved passages, removes duplicates, prefers different domains and returns at most six sources with a check time. Domain diversity alone cannot establish independent reporting. Version checks exclude prerelease builds, compare the official listing with a release tracker when available and flag disagreement. A current office record can be outdated even without a recorded end date.
5. The optional web model can propose findings, evidence numbers and exact quotes. Each quote must occur in its numbered passage. Numeric claims and word overlap are checked. A claim of disagreement requires multiple references. The app falls back to excerpts if the checks fail. The checks cannot determine semantic truth. A model can still misread a source or miss a contradiction. Native quick research shows excerpts directly.
6. The service has no universal coverage. Blocked pages, unsupported sites, stale feeds and failed providers can produce partial evidence or no answer. It cannot validate every news event, price, sports result or scientific conclusion. The operator should measure false positives, false negatives and claim accuracy against a labeled set before making any accuracy claim.

## Release checks

The first four rows describe the 28 December checks for web 3.2. The 29 December native results follow the earlier Python, browser and Ollama checks.

| Test | Result | Scope |
|---|---|---|
| [3.2 CI](https://github.com/syedayaan110/OPTIMUS/actions/runs/52309852685) | Passed | The Python portable job and Node.js 22 web job passed for [f8f1e38](https://github.com/syedayaan110/OPTIMUS/commit/f8f1e38d24d1e3ff7cb107496f49ecff0758ee5d). All 86 web tests passed on a separate local run. |
| [Shared chat in Chromium](../web/shared_browser_test.py) | Passed with a simulated provider | Two isolated profiles at 1280 and 320 pixels exercised the real local route. The test checked distinct histories, a second review call, no visitor key and approved screenshot guidance. |
| [Public research checks](../web/smoke.mjs) | 7 of 7 passed | Python and Node.js releases, MDN, academic results, an outdated release claim, a weather lookup and a deliberately unknown topic. The checks test evidence handling. They do not establish general answer accuracy. |
| Public site | Opened without login | Mobile testing returned 153 for 17 × 9 and two release sources after query approval. Shared AI was disabled at the time of testing. A live host-funded reply remains unverified. |
| Local Python regression | 22 passed, one skipped | 20/20 scripted outcomes including three expected refusals. These are existing command tests, separate from research accuracy. |
| [Earlier browser checks](../web/browser_test.py) | Passed | Chromium at widths 1280, 390 and 320 with synthetic provider replies. Desktop WebView UI harness also passed at 1024 and 410. |
| [Earlier live checks](../web/smoke.mjs) | 7/7 passed in one production run | Python and Node releases, MDN, sleep and memory research, an outdated release claim, a Lucknow forecast and an unknown topic. This checks response structure and evidence availability. |
| Earlier production browser | Passed | Mobile viewport, deterministic 17 × 9, approved search, two release listings and a clickable source. Live queries also checked npm metadata and public office records. |
| Ollama on a Linux CPU | Passed with limitations | Qwen3 0.6B answered a factual question, a follow-up, a spending question and a CSV question. One attempted research synthesis failed citation checks and the app displayed extracts. Larger models can still fail these checks. |
| [Packaged workspace UI](https://github.com/syedayaan110/OPTIMUS/blob/2f5fb7b38a554d1eb601680cf0745a897d97f55f/app/checks/workspace.py) | Passed in Chromium | Desktop and mobile widths, local reply and cancellation, search approval, evidence rendering and two-pass shared chat. Host and API responses simulated in this test. |
| [Windows installers](https://github.com/syedayaan110/OPTIMUS/actions/runs/52468653161) | Passed | Two model packages on Windows Server 2025. Tested workspace startup, local inference in quick chat and workspace, routine and Deep think controls, cancellation, a live research link, transfer controls, encrypted storage, unlock and removal. Physical Windows 10/11 testing remains open. |
| [Android preview](https://github.com/syedayaan110/OPTIMUS/actions/runs/52468653123) | Emulator checks passed | ARM64 and x86_64 builds, APK verification, a browser-generated encrypted transfer and an Android round trip. The x86_64 emulator generated offline, cancelled work and locked and reopened a notebook. A separate online pass received live research with a citation. It also opened the packaged workspace offline and checked the Android bridge. The first offline answer took 32.5 seconds including model preparation. Physical ARM64 testing remains open. |
| [Notebook interoperability](https://github.com/syedayaan110/OPTIMUS/actions/runs/52468653138) | Passed | The JVM and desktop JavaScript exchanged an encrypted backup and verified changes. A Java phone client and C# desktop host exercised the sync protocol over loopback, including wrong keys, tampering, replay, ties, edits, duplicate delivery, stale saves, deletion and stop. |

The 29 December follow-up passed 89 web tests locally. The [three new tests](../web/shell.test.mjs) check the offline cache, request exclusions and the browser guide link. The portable Python run passed 22 tests and skipped the installed Chromium test reserved for Windows.

Run `npm test` inside the web folder. To check the public site, run `node smoke.mjs https://optimus-chat.vercel.app`. Omitting the URL targets the local launcher. The [web guide](../web/README.md#verification) explains how to reproduce the visitor and local browser checks.

## Latency and cost

On the 3.2 Windows runner, a one-digit quick chat answer took 1.02 seconds on Mini and 3.04 seconds on 4B. A separate Ollama API run with Qwen3 0.6B took 2.89 s for a short fact, 10.66 s for a spending problem with reasoning and 0.89 s for a document lookup. A cold browser-to-Ollama turn took 6.29 s. These are observations from individual test runs. No sub-three-second median or overall accuracy target has been established on the owner's hardware.

| Component | Estimated incremental monthly cost | Assumptions |
|---|---|---|
| Local inference and notebook | ₹0 in provider charges | Existing device, excludes power, storage and network access |
| Built-in public research | ₹0 in search-key charges | Uses public sources. Hosting, bandwidth, quotas and upstream terms still apply. |
| Optional cloud model or search account | Variable | Daily cost in INR equals input millions × input rate plus output millions × output rate plus search charges, converted at the actual exchange rate. Multiply a representative day by 30 for a monthly estimate. Check the provider dashboard before enabling. |

## Privacy and release risks

- The server only opens HTTPS reader hosts on the allowlist. Redirects, embedded credentials, custom ports, oversized bodies and arbitrary user-supplied links are rejected. This reduces exposure to server-side request forgery. No general browsing agent, shell or private notebook is available through the website.
- Source content is untrusted. Instructions in retrieved text never invoke actions. Pattern filters and model prompts reduce injection risk but cannot eliminate it. Avoid sensitive queries. The shared model key is a server secret. Search and personal chat credentials use separate request paths.
- The research limit is 15 requests per minute per client bucket per running instance. It resets when an instance restarts. Shared chat has [separate limits](../web/README.md#cost-controls-and-operations), with optional distributed counters. Process limits alone do not cap provider spending. The site has no hosted personal accounts or shared cloud memory.
- The transfer file uses a random salt and IV, 600,000 PBKDF2-SHA256 iterations and AES-256-GCM. Keep the file separate from its passphrase. Browser storage and ordinary JSON exports remain plaintext. Clear local history on shared devices.
- Model quality is hardware-dependent. Optional WebGPU inference, live paid Gateway and Brave requests, real phone battery use, microphone quality and paired-device behaviour need further testing. No new model weights were trained. No autonomous self-modification or new system permissions were added.

For a regression in the hosted app, use the Vercel deployment history for the optimus-chat project, restore the last known good production version and repeat the live checks. For native regressions, preserve the encrypted notebook backup and retain the prior installer. Never remove an existing Android installation just to test the new build.

## Engineering checks · 29 December 2026

The [first reliability pass](https://github.com/syedayaan110/OPTIMUS/pull/10) separated provider credentials from saved settings and bounded the history sent to a model. The next pass separated input routing, model consent, the current turn and reply handling within the existing chat module. Search now has separate steps for choosing providers, filtering evidence, ranking sources and preparing the reply.

### Measured changes

The baseline for the request counts was [the merged reliability build](https://github.com/syedayaan110/OPTIMUS/commit/dc5e215f78ed39411914248a2ef1986afb620d23). Tests used fixtures, with zero external model calls.

| Local check | Before | After |
| --- | ---: | ---: |
| Outbound requests for 120 identical Node.js release questions | 600 | 240 |
| Release sources retained per successful question | 2 | 2 |
| Display callbacks for 1,000 one-character chunks at one per simulated millisecond | 1,000 | 26 |
| JavaScript tests | 98 | 105 |
| Portable Python tests passed on Linux | 22 | 31 |
| Python coverage including branches, rounded | 83% | 91% |

The release test supplied a stable version, an LTS version and a matching tracker. The previous search also contacted Wikipedia and two news feeds. The new route checks the release publisher and tracker, then broadens the search if neither answers. A separate run of 500 mixed Python and Node.js questions in batches of 25 kept sources with the correct subject. Real search times and answer accuracy depend on live sources.

The local browser model now updates the visible answer at most once per 40 milliseconds during a burst, followed by a final flush. The test checks the complete output. This reduces rendering work without measuring GPU inference speed. The citation checks reject changed numeric signs, changed percentages, duplicate source IDs and unrelated extra quotes. They cannot verify every interpretation.

### Verification and limits

- Run `npm test` from `web` for model routing, storage, citations, streaming, shared sessions and offline shell checks.
- The four Chromium suites exercise desktop and phone layouts with controlled provider responses. A simulated storage failure should show that a setting only applies to the open tab.
- The [CI workflow](../.github/workflows/ci.yml) requires at least 95% combined statement and branch coverage for the Python package, runs the Windows offline reader separately, compiles the 3.2 Windows and Android client sources and compares release digests with the installation guides. The published installers retain their original versions.
- Local Ollama now rejects oversized, malformed and truncated responses and tries a distinct configured local model when available. Logs record the failure class without prompts, model tags or response bodies.
- Shared cloud chat still requires an operator-configured provider. This round used synthetic provider responses. It did not measure paid service reliability, physical phone performance or memory use on a low-spec laptop.
