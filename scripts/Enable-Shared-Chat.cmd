@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul || (echo Install Node.js 22 or newer first. & pause & exit /b 1)
where vercel >nul 2>nul || (echo Install Vercel CLI with npm install --global vercel and then run vercel login. & pause & exit /b 1)
node enable-shared.mjs
set "result=%errorlevel%"
pause
exit /b %result%
