# Windows x64

For a desktop installation without Python, use the [Windows installers and checksums](https://github.com/syedayaan110/OPTIMUS/releases/tag/windows-v0.5.0-preview1). The [Windows app guide](../../app/windows/RELEASE.md) covers requirements, local chat and backups. Both 0.5 installers include the model.

## Separate Python workspace for developers

For a first trial on a laptop that already has Python 3.15, install 64-bit Python 3.14 alongside it. Use `py -3.14 -V` to verify the selected interpreter. Extract the full ZIP and open **Open-OPTIMUS.cmd** in that folder. It is a source launcher. Skip the model download to test local commands first. The older scripts/Setup.ps1 creates a different environment for the classic assistant. Running it from the account home folder will fail if the project files are elsewhere.

For a quick trial, use [the public notebook](https://optimus-ayaan.vercel.app/). For local inference use the [rebuild ZIP](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/next/local-intelligence.zip) and extract it fully. Open PowerShell **in the extracted folder containing backend and requirements-local.txt**. Use a normal account. Install x64 Python 3.14 alongside any existing version. The portable API tests ran on Python 3.14.10 on Linux. Windows remains unverified.

```powershell
Test-Path .\requirements-local.txt
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-local.txt
.\.venv\Scripts\python.exe -m unittest tests.test_local tests.test_runtime
.\.venv\Scripts\python.exe -m scripts.install_model
.\.venv\Scripts\python.exe -m backend
```

If Test-Path prints False, stop and open the extracted project directory. The optional model step downloads the pinned CPU bundle and about 2.5 GB of weights. Keep at least 3 GB of free space for those files. The destination must be new. Omit that step to use local commands without an LLM.

The session token is private. Never paste it into a support ticket. Use the local address printed in the terminal. Stop with Ctrl+C. For low memory, try `-m backend --context 2048`. The local vault is in the Windows user profile under OptimusLocal. Back it up privately on the same account before changing anything.

### Earlier installer blocked

The 0.3 and 0.4 Windows previews lack an embedded Authenticode certificate. [Review the hashes](EXISTING_SYSTEM_AUDIT.md) and [Microsoft’s Smart App Control guidance](https://support.microsoft.com/en-gb/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions). Keep protection enabled. On the exact Windows device check the event time, scan the file with Microsoft Defender and inspect `Get-AuthenticodeSignature` and `Get-FileHash -Algorithm SHA256` for its path. A matching digest alone does not establish safety. Hold distribution for a signed, verified build.

With Python 3.14 already installed, the optional development launcher is **Open-OPTIMUS.cmd**. It asks before the initial environment and model setup. It creates .local-venv separately from the older Python tray environment. Select the Python executable in that environment when installing optional perception support. This script has not been run on Windows here.
