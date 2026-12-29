@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or newer from https://nodejs.org/ first. & pause & exit /b 1)
node -e "if(parseInt(process.versions.node) < 22)process.exit(1)" || (echo Please upgrade to Node.js 22 or newer. & pause & exit /b 1)
echo Opening OPTIMUS on this PC. Leave this window open while chatting.
node web\local.mjs --open
if errorlevel 1 pause
