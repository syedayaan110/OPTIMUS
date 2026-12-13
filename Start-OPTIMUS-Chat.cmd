@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 first. & pause & exit /b 1)
where ollama >nul 2>&1 || (echo Install Ollama from https://ollama.com/download/windows first. & pause & exit /b 1)
ollama pull qwen3:4b
if errorlevel 1 (echo Model setup failed. Start Ollama and retry. & pause & exit /b 1)
start "" http://127.0.0.1:8787
node web\local.mjs
pause
