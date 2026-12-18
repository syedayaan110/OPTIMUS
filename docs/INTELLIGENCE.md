# OPTIMUS intelligence release · 18 December 2026

[Try it](https://optimus-chat.vercel.app) · [Setup](../web/README.md) · [Code review](https://github.com/syedayaan110/OPTIMUS/pull/8)

## Audit and release sequence

The production HTML, script and stylesheet matched the web directory of [05b3ad7](https://github.com/syedayaan110/OPTIMUS/tree/05b3ad7/web). Chat 2.0 selected WebLLM, Ollama or one cloud model. It retained recent messages. Its system prompt disallowed web and document access. The three original API tests used a simulated provider. The native preview had its own offline models, speech, encrypted notebook, network pairing and separate notebook research. It had no shared research call in normal chat.

The upgrade kept the existing brand, layout, history format, language preferences, notebook and local models. The project has separate release lines. The web and Python source live on main. Native releases retain their own source tags, build inputs and independent CI. The historical public notebook remains untouched.

| Stage | Implementation and risk | Verification and status |
|---|---|---|
| Request routing | [Intent and context](../web/public/intelligence.js) classify the question before inference. Keyword rules can miss implied recency or misread a phrase. | Direct, complex, multilingual, technical and restricted input tests passed. Use explicit modes to override a poor route. |
| Research | [Endpoint](../web/api/research.js) accepts a single public topic. [Readers](../web/retrieval.js) search published page extracts, academic abstracts, registries, manuals and selected news feeds. Reader limits can miss relevant material. | Tested against live services. The optional Brave adapter used fixtures. Check a numbered link and the retrieved passage. |
| Reasoning | [Cloud handler](../web/api/chat.js) uses Flash Lite by default and offers Flash for harder turns. [Local launcher](../web/local.mjs) can choose a separate reasoning model. An alternate engine can change quality and price. | Real Ollama inference passed representative prompts. Gateway failures, input limits, roles and model selection used fixtures. Live paid inference remains unverified. |
| Documents | Up to four ranked 700-character passages from a 500 KB UTF-8 file. Content stays out of web search. An explicit confirmation precedes a cloud file question. | Synthetic CSV retrieval and an actual local model answer passed. No guarantee of whole-document coverage. Test tables with a known value. |
| Transfer | [Encrypted chat copies](../web/public/handoff.js) and the native OPT1 readers carry conversation text. Imports require the passphrase and create local context. Keep passwords out of messages. | Wrong password, tampering and private-line exclusion tested. Native imports resume the last exchange. Manual transfer has no automatic conflict reconciliation. |
| Release | Private preview, live source probes, GitHub CI, production deployment and post-deployment checks. Separate Windows and Android jobs exercise native packages before publication. | See the records below. Real-device testing and a broader factual accuracy benchmark remain open. |

## What the answer means

1. The web app can answer ordinary arithmetic without a model. For open-ended questions, the chosen model receives recent conversation context within a character budget. Web context is limited to 12 messages. Native models receive up to two short local exchanges.
2. Research shows a query preview. The user can cancel or skip search. Public clients post to `https://optimus-chat.vercel.app/api/research`. The loopback launcher runs the same handler locally. Files, notebook records and model credentials stay out of the query. A follow-up may include a prior question in the preview.
3. The server retrieves text from Wikipedia, Crossref or Europe PMC, reads selected pages from approved domains, and can query Python, Node.js, npm and PyPI release data. It can inspect selected official manuals, BBC and Guardian world feeds and their articles, and dated Wikidata office records. Sources vary by query and upstream availability. An abstract is identified as such. A current weather request uses a public city location and the nearest forecast hour from [MET Norway](https://api.met.no/) with attribution under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This is a forecast estimate. Ambiguous city names can resolve incorrectly.
4. The server ranks retrieved passages, removes duplicates, prefers different domains and returns at most six sources with a check time. Domain diversity alone cannot establish independent reporting. Version checks exclude prerelease builds, compare the official listing with a release tracker when available and flag disagreement. A current office record can be outdated even without a recorded end date.
5. The optional web model can propose findings, evidence numbers and exact quotes. Each quote must occur in its numbered passage. Numeric claims and word overlap are checked. A claim of disagreement requires multiple references. The app falls back to excerpts if the checks fail. The checks cannot determine semantic truth. A model can still misread a source or miss a contradiction. Native quick research shows excerpts directly.
6. The service has no universal coverage. Blocked pages, unsupported sites, stale feeds and failed providers can produce partial evidence or no answer. It cannot validate every news event, price, sports result or scientific conclusion. The operator should measure false positives, false negatives and claim accuracy against a labeled set before making any accuracy claim.

## Release checks

| Test | Result | Scope |
|---|---|---|
| [GitHub CI](https://github.com/syedayaan110/OPTIMUS/actions/runs/50280057559) | Passed | Python portable job and Node 22 web job. The web suite contains 45 automated cases covering routing, search, error paths, quotes, credentials, files and transfer. |
| Local Python regression | 22 passed, one skipped | 20/20 scripted outcomes including three expected refusals. These are existing command tests, separate from research accuracy. |
| [Browser checks](../web/browser_test.py) | Passed | Chromium at widths 1280, 390 and 320 with synthetic provider replies. Desktop WebView UI harness also passed at 1024 and 410. |
| [Live checks](../web/smoke.mjs) | 7/7 passed in one production run | Python and Node releases, MDN, sleep and memory research, an outdated release claim, a Lucknow forecast and an unknown topic. This checks response structure and evidence availability. |
| Production browser | Passed | Mobile viewport, deterministic 17 × 9, approved search, two release listings and a clickable source. Live queries also checked npm metadata and public office records. |
| Ollama on a Linux CPU | Passed with limitations | Qwen3 0.6B answered a factual question, a follow-up, a spending question and a CSV question. One attempted research synthesis failed citation checks and the app displayed extracts. Larger models can still fail these checks. |
| [Windows installers](https://github.com/syedayaan110/OPTIMUS/actions/runs/50279143212) | Passed | Two model packages on Windows Server 2025. Tested launch, local inference, cancellation, a live research link, transfer controls, encrypted storage, unlock and removal. Physical Windows 10/11 testing remains open. |
| [Android preview](https://github.com/syedayaan110/OPTIMUS/actions/runs/50279988016) | Emulator checks passed | ARM64 and x86_64 builds, APK verification, a browser-generated encrypted transfer and an Android round trip. The x86_64 emulator generated offline, cancelled work and locked and reopened a notebook. A separate online pass received live research with a citation. The first offline answer took 49.7 s on the emulator including model preparation. Physical ARM64 testing remains open. |
| [Notebook interoperability](https://github.com/syedayaan110/OPTIMUS/actions/runs/50281030110) | Passed | The JVM and desktop JavaScript exchanged an encrypted backup and verified changes. A Java phone client and C# desktop host exercised the sync protocol over loopback, including wrong keys, tampering, replay, ties, edits, duplicate delivery, stale saves, deletion and stop. |

Run `npm test` inside the web folder for deterministic regression tests. Run `node smoke.mjs` separately to send the seven fixed public topics to production. Upstream results change. Inspect a failure before retrying. The three local UI widths use Playwright and the launcher described in the [web guide](../web/README.md).

## Latency and cost

The Windows runner answered a one-digit calculation in 1.30 s on Mini and 5.07 s on 4B. A separate Ollama API run with Qwen3 0.6B took 2.89 s for a short fact, 10.66 s for a spending problem with reasoning and 0.89 s for a document lookup. A cold browser-to-Ollama turn took 6.29 s. These are observations from individual test runs. No sub-three-second median or overall accuracy target has been established on the owner's hardware.

| Component | Estimated incremental monthly cost | Assumptions |
|---|---|---|
| Local inference and notebook | ₹0 in provider charges | Existing device, excludes power, storage and network access |
| Built-in public research | ₹0 in search-key charges | Uses public sources. Hosting, bandwidth, quotas and upstream terms still apply. |
| Optional cloud model or search account | Variable | Daily cost in INR equals input millions × input rate plus output millions × output rate plus search charges, converted at the actual exchange rate. Multiply a representative day by 30 for a monthly estimate. Check the provider dashboard before enabling. |

## Privacy and release risks

- The server only opens HTTPS reader hosts on the allowlist. Redirects, embedded credentials, custom ports, oversized bodies and arbitrary user-supplied links are rejected. This reduces exposure to server-side request forgery. No general browsing agent, shell or private notebook is available through the website.
- Source content is untrusted. Instructions in retrieved text never invoke actions. Pattern filters and model prompts reduce injection risk but cannot eliminate it. Avoid sensitive queries. The app uses no shared inference credential.
- The research limit is 15 requests per minute per client bucket per running instance. It resets when an instance restarts. Public release at greater scale needs a distributed rate limit, abuse monitoring and quotas. This release has no hosted personal accounts or shared cloud memory.
- The transfer file uses a random salt and IV, 600,000 PBKDF2-SHA256 iterations and AES-256-GCM. Keep the file separate from its passphrase. Browser storage and ordinary JSON exports remain plaintext. Clear local history on shared devices.
- Model quality is hardware-dependent. Optional WebGPU inference, live paid Gateway and Brave requests, real phone battery use, microphone quality and paired-device behaviour need further testing. No new model weights were trained. No autonomous self-modification or new system permissions were added.

For a regression in the hosted app, use the Vercel deployment history for the optimus-chat project, restore the last known good production version and repeat the live checks. For native regressions, preserve the encrypted notebook backup and retain the prior installer. Never remove an existing Android installation just to test the new build.
