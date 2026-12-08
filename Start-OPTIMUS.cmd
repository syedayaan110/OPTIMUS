@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "optimus\__main__.py" goto :extract
if not exist "requirements.txt" goto :extract
if exist ".venv\Scripts\python.exe" goto :install
py -3 -m venv .venv
if errorlevel 1 goto :error
:install
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto :error
".venv\Scripts\python.exe" -m optimus
if errorlevel 1 goto :error
popd
exit /b 0
:extract
echo Extract the whole project before opening this launcher.
goto :failed
:error
echo OPTIMUS could not start. The message above shows the failed step.
:failed
pause
popd
exit /b 1
