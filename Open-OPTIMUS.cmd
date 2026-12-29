@echo off
setlocal
cd /d "%~dp0"
if not exist ".local-venv\Scripts\python.exe" (
    echo OPTIMUS local development edition. Requires Python 3.14 x64.
    choice /M "Create an isolated environment and install dependencies"
    if errorlevel 2 exit /b 1
    py -3.14 -m venv .local-venv || goto failed
)
if not exist ".local-venv\ready" (
    ".local-venv\Scripts\python.exe" -m pip install -r requirements-local.txt || goto failed
    ".local-venv\Scripts\python.exe" -m unittest tests.test_local tests.test_runtime || goto failed
    echo ready>".local-venv\ready"
)
if not exist "%USERPROFILE%\OptimusModels\qwen3-4b\Qwen3-4B-Q4_K_M.gguf" (
    choice /M "Download the pinned Qwen3-4B CPU bundle now, about 2.5 GB"
    if not errorlevel 2 ".local-venv\Scripts\python.exe" -m scripts.install_model
)
".local-venv\Scripts\python.exe" -m backend --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo Setup or launch failed. Read docs\next\INSTALLATION_WINDOWS.md. Keep Windows protections enabled.
pause
exit /b 1
