#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -x .local-venv/bin/python ]; then
    printf 'Create an isolated Python 3.14 environment and install local dependencies? [y/N] '
    read -r answer
    case "$answer" in y|Y) python3.14 -m venv .local-venv ;; *) exit 1 ;; esac
fi
python=.local-venv/bin/python
if [ ! -e .local-venv/ready ]; then
    "$python" -m pip install -r requirements-local.txt
    "$python" -m unittest tests.test_local tests.test_runtime
    touch .local-venv/ready
fi
if [ ! -f "$HOME/OptimusModels/qwen3-4b/Qwen3-4B-Q4_K_M.gguf" ]; then
    printf 'Download the pinned Qwen3-4B CPU bundle (about 2.5 GB)? [y/N] '
    read -r answer
    case "$answer" in y|Y) "$python" -m scripts.install_model || echo 'Starting without the new model.' ;; esac
fi
exec "$python" -m backend --open
