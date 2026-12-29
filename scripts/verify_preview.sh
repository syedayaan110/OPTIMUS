#!/bin/sh
# From a clean checkout and an activated Python 3.14 environment.
set -eu
cd "$(dirname "$0")/.."
root="$PWD"
python -m pip check
python tests/gate0.py
python -m scripts.check_release
python -m compileall -q optimus backend scripts desktop tests
python -m pytest -q -rs tests
set -- backend scripts/check_install.py scripts/package_preview.py scripts/check_release.py scripts/bench_reviews.py scripts/check_workspace.py tests/test_register.py tests/test_integrity.py tests/test_reviews.py tests/test_workflows.py
python -m ruff check --select E9,F,I "$@"
python -m ruff format --target-version py311 --check "$@"
python -m mypy --ignore-missing-imports --follow-imports=silent backend/plans.py backend/workflows.py backend/service.py scripts/bench_reviews.py scripts/package_preview.py scripts/check_install.py scripts/check_release.py
node --check backend/ui/client.js
python -m scripts.check_workspace
python demo/test_public.py
python -m scripts.bench_reviews
temp="$(mktemp -d)"
trap 'rm -rf -- "$temp"' EXIT
python -m scripts.package_preview "$temp/preview.zip"
python -m scripts.package_preview "$temp/second.zip"
cmp "$temp/preview.zip" "$temp/second.zip"
cd "$temp"
python -m zipfile -e preview.zip .
sha256sum -c SHA256SUMS
python -m venv clean
. clean/bin/activate
python -m pip install -q -r requirements-linux314.lock ./*.whl
python -m pip check
python "$root/scripts/check_install.py"
