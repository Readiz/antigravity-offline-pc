@echo off
rem Runs auto-review.js with the desktop app's own Node.js, or with an installed one.
set "APP=%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe"
if not exist "%APP%" goto node
set ELECTRON_RUN_AS_NODE=1
"%APP%" "%~dp0auto-review.js"
exit /b

:node
node "%~dp0auto-review.js"
