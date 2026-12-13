# Reproducing the checks

Run in a clean development checkout on Debian x64 with Python 3.14 and Node. Use disposable data. The Linux runtime lock pins the 26 dependencies used in the package trial. The QA tools are separate. Chromium installation requires network access. If you already have a compatible headless shell, export its path as CHROME_BIN instead.

```sh
python3.14 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-linux314.lock pytest==9.2.0 playwright==1.66.0 ruff==0.17.7 mypy==2.4.1 hatchling==1.33.0
python -m pip check
python -m playwright install chromium
python tests/gate0.py
python -m compileall -q optimus backend scripts desktop tests
python -m pytest -q -rs tests
python -m ruff check --select E9,F,I backend scripts/check_install.py scripts/package_preview.py scripts/bench_reviews.py scripts/check_workspace.py tests/test_register.py tests/test_integrity.py tests/test_reviews.py tests/test_workflows.py
python -m ruff format --target-version py311 --check backend scripts/check_install.py scripts/package_preview.py scripts/bench_reviews.py scripts/check_workspace.py tests/test_register.py tests/test_integrity.py tests/test_reviews.py tests/test_workflows.py
python -m mypy --follow-imports=silent --ignore-missing-imports backend/service.py backend/plans.py backend/workflows.py scripts/check_install.py scripts/package_preview.py scripts/bench_reviews.py
node --check backend/ui/client.js
python -m scripts.check_workspace
python demo/test_public.py
python -m scripts.bench_reviews
```

The formatter keeps parentheses around multiple exception types for compatibility with older tools. The interpreter under test is Python 3.14. Type checks cover the selected modules and do not establish repository-wide type safety. The permanent register test checks row structure and paths only. Browser capture tests use fake camera and microphone devices. Check the [field plan](FIELD_TRIAL.md) independently.

## One-command repeat

With the environment active, `python -m pip install -r requirements-review.txt` installs the pinned direct QA tools and the Linux runtime set. Install Chromium as above, then run `sh scripts/verify_preview.sh` from the Git checkout. The script runs the checks, measures the two-step workflow, builds twice and performs a second installation in a temporary directory. Its file scan checks common key patterns and private artifact types in tracked working files. It cannot detect all secrets or inspect Git history. Never post raw failure logs that could contain private material.

## Fresh package test

Use a new output path. The builder refuses to overwrite an existing ZIP. This step requires Linux pseudo-terminals and the pip package index.

```sh
root="$PWD"
temp="$(mktemp -d)"
python -m scripts.package_preview "$temp/preview.zip"
python -m scripts.package_preview "$temp/second.zip"
cmp "$temp/preview.zip" "$temp/second.zip"
cd "$temp"
python -m zipfile -e preview.zip .
sha256sum -c SHA256SUMS
python -m venv clean
. clean/bin/activate
python -m pip install -r requirements-linux314.lock ./*.whl
python -m pip check
python "$root/scripts/check_install.py"
```

The [package notes](PACKAGE.md) cover a manual test, rollback and limitations. Compare published digests with [the test report](TEST_REPORT.md). The lock pins versions. It does not authenticate every downloaded dependency or freeze the OS.

## Independent checks

- Use a separate environment with pip-audit installed. Run `python -m pip_audit --disable-pip --no-deps -r requirements-linux314.lock` against advisory data. Review any skipped packages manually.
- Run `DEMO_URL=https://optimus-ayaan.vercel.app/ python demo/test_public.py` in a fresh browser for the already public notebook. This submits no personal information.
- Run the optional [model procedure](MODEL_DOCUMENTATION.md) and [existing inference tests](TEST_REPORT.md) against verified files. Model timings in this branch come from the earlier CPU run.
- Main has its own Chat 2.0 Node tests. Check out the recorded revision in an independent directory. Run `node --test web/test.mjs`. The test stubs its provider.
