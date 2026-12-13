# Linux x64 · local development build

For the verified wheel use the [package instructions](PACKAGE.md) and [checksums](TEST_REPORT.md). The following alternative runs directly from the source checkout. Use `--workspace research --offline --no-capture` for a restricted session.

Open a terminal in the branch root. Use Python 3.14 with venv support. Do not run as root.

```sh
python3.14 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-local.txt
python -m unittest tests.test_local tests.test_runtime
python -m scripts.install_model
python -m backend
```

The optional install step downloads the Linux CPU package and Qwen3-4B into a new folder at ~/OptimusModels/qwen3-4b. It checks both hashes and installs into the destination only after verification. To use your own folder, pass it to the installer, then run `python -m backend --models /path/to/that/folder`. Existing notebook commands are available without the weights.

On first use choose a unique vault passphrase of at least 12 characters. No password recovery service exists. Keep the terminal private, open the printed loopback address and use the session token only there. Stop the foreground service with Ctrl+C. Back up ~/OptimusLocal privately after stopping. No daemon or autostart entry is installed.
