[CmdletBinding()]
param([switch]$Desktop, [switch]$VoiceModels, [switch]$AutoStart)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
function Check-Exit([string]$What) {
    if ($LASTEXITCODE -ne 0) { throw "$What failed (exit $LASTEXITCODE)." }
}
if (-not (Test-Path ".venv\Scripts\python.exe")) {
    & py -3.11 -m venv .venv
    Check-Exit "Creating Python 3.11 virtual environment"
}
$python = (Resolve-Path ".venv\Scripts\python.exe").Path
$requirements = if ($Desktop -or $VoiceModels -or $AutoStart) { "requirements-desktop.txt" } else { "requirements.txt" }
& $python -m pip install -r $requirements
Check-Exit "Installing dependencies"
if ($requirements -eq "requirements-desktop.txt") {
    & $python -m playwright install chromium
    Check-Exit "Chromium installation"
}
if ($VoiceModels) {
    & $python -m scripts.models
    Check-Exit "Speech model downloads"
}
& $python tests/gate0.py
Check-Exit "Design gate"
& $python -m unittest -v tests.test_brain
Check-Exit "Text acceptance tests"
if ($Desktop) {
    & $python -m unittest -v tests.test_desktop
    Check-Exit "Desktop contract tests"
}
if ($AutoStart) {
    $startup = [Environment]::GetFolderPath("Startup")
    $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $startup "OPTIMUS.lnk"))
    $shortcut.TargetPath = (Resolve-Path ".venv\Scripts\pythonw.exe").Path
    $shortcut.Arguments = "-m desktop"
    $shortcut.WorkingDirectory = (Get-Location).Path
    $shortcut.Save()
}
Write-Host "Text assistant: .\.venv\Scripts\python.exe -m optimus"
if ($requirements -eq "requirements-desktop.txt") {
    Write-Host "Desktop: .\.venv\Scripts\python.exe -m desktop"
}
