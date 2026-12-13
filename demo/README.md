# OPTIMUS browser preview

[Open the live notebook](https://optimus-ayaan.vercel.app/) · [Leave a review](https://github.com/syedayaan110/OPTIMUS/issues/2) · [Native device tests](../app/VERIFICATION.md)

I wanted a way for someone to test OPTIMUS between classes, without an installer, a key or a new account. This page starts with a fictional study notebook. Refresh to start over.

## What to try

1. Select **Review plan**. Check that the proposed task, ₹45 expense and weekly plan match the command. Choose **Cancel** to leave the sample unchanged.
2. Review the plan again and choose **Run plan**. The new task appears in the weekly plan and the balance goes from ₹0 to ₹45.
3. Choose **How much have I spent?** under the examples. Verify the answer, then choose **Undo**. The task and the expense should disappear together.
4. Try `task Never saved && expense -1 wrong`. The page should reject the batch before it changes the notebook.
5. Try a sentence without a command verb. Check the suggested category, change it if necessary and opt into learning that label for this session. Undo removes that example too.

**Command** runs the [notebook planner](../app/web/engine.js). **Ask my notebook** uses [local lookup and intent classification](../app/web/assistant.js). It can answer a few kinds of questions about your entries. The [classifier](../app/training/README.md) was trained on English, Hindi and Urdu text from Amazon MASSIVE, including SLURP. The label examples you can add in this tab belong to a separate, temporary learner.

The website has no sign-in, database, cloud chat, analytics script or device bridge. The host receives requests for static assets. Notebook changes and example labels stay in this tab’s memory. The Feedback link opens a public GitHub issue without attaching any entries. Use fictional data. For the separate apps, read the [device guide](../app/DEVICES.md).

## Build from source

From the repository root on the `preview/offline-notebook` branch, use Python 3.11+ and an empty destination. The script copies only an explicit list of static files and prints their SHA-256 hashes. Reuse the exact engine, model weights and licensed fonts from the Windows notebook.

```sh
python demo/build.py ../optimus-demo-site
python -m http.server 8000 --bind 127.0.0.1 --directory ../optimus-demo-site
```

Visit [localhost](http://127.0.0.1:8000/). The static host applies the extra headers from [vercel.json](vercel.json) on deployment. The local Python server serves the page’s own content policy.

## Run the browser tests

```sh
python -m pip install "playwright>=1.48,<2"
python -m playwright install chromium
python demo/test_public.py
```

For a deployed copy set `DEMO_URL` to its HTTPS origin, including a trailing slash, before running the last command. For an existing Chromium install, set `CHROME_BIN` to its executable. The tests use a new browser context at each width.

On 13 December 2026 the local build and [public site](https://optimus-ayaan.vercel.app/) passed the Chromium scenarios at **360, 390, 820 and 1344 CSS pixels**. They cover preview, cancel, a three-step plan, a spending question, undo, rejected commands, note lookup, literal HTML, learning a corrected label, flashcards, Hinglish, resetting and reloading. The test also checks the feedback destination, storage and network requests. These viewport checks do not establish compatibility with physical devices or other browsers.

[Inter licence](../app/web/inter-license.txt) · [Noto Sans Arabic licence](../app/web/noto-sans-arabic-license.txt) · [Dataset notice and modifications](../app/training/README.md#data-and-attribution)
