@echo off
cd /d "%~dp0"
echo Starting Ahmedabad EV Dashboard...
echo.
echo Open this link in your browser:
echo http://localhost:4173/
echo.
"C:\Users\khush\AppData\Local\OpenAI\Codex\bin\node.exe" serve-dashboard.mjs
pause
