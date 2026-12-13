# OPTIMUS local preview 0.5.0.dev1

This unsigned development package was built for testing with 64-bit CPython 3.14 on Linux. Use a new directory under your own account. It contains the local Python service, interface, command engine, document importer and optional model installer. No model weights, personal records, signing material, Windows tray, phone app or microphone model are included. The software inventory covers the 26 pinned Python dependencies only. Allow an internet connection for dependency installation. Use a disposable vault for this preview.

## Installation on Linux

Extract the ZIP and open a terminal in the extracted folder. Check the archive digest against the development report before trusting its internal checksums.

```sh
sha256sum -c SHA256SUMS
python3.14 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-linux314.lock ./optimus_local_preview-0.5.0.dev1-py3-none-any.whl
python -m pip check
optimus-local --workspace academic --home "$PWD/test-vault" --offline --no-capture --open
```

Choose a unique test passphrase of at least 12 characters. Enter the temporary token from your terminal on the local page only. Select Commands. Enter `task Revise Python && expense 45 tea`. Cancel the first preview. Review again and run it. Check the last receipt. Preview `total expenses` and expect ₹45.00. Preview and approve `undo`, then verify ₹0.00. End session revokes the token. Ctrl+C stops the foreground server. Restart it, unlock and choose Resume after a stop.

The optional `python -m backend.install_model` downloads the pinned CPU runtime and about 2.5 GB of model weights. It is a separate user decision. Local commands and private notes work without it. Keep at least 3.8 GiB of RAM available for a small context. A low-memory device may refuse generation. No GPU or mobile support is asserted for this package.

## Recovery

Keep the test vault separate from important data. After stopping the service, copy the whole vault directory to a private location before any upgrade. Loss of the passphrase prevents recovery. To uninstall, deactivate and remove only the dedicated virtual environment. The vault and optional model files are separate. Do not downgrade an active vault to an older writer. An internal checksum detects accidental damage and cannot establish publisher identity.
