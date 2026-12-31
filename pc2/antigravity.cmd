@echo off
rem Run on PC2. Edit these three lines for your setup.
set RELAY=http://192.168.251.1:8899
set PROJECT=C:\work\project
set AGY=C:\tools\agy.exe

rem These apply only to this window and the programs it starts.
rem Windows network and certificate settings are not changed.
set HTTPS_PROXY=%RELAY%
set HTTP_PROXY=%RELAY%
set NO_PROXY=localhost,127.0.0.1,192.168.251.1,192.168.251.251

rem certs.pem comes from make-certs.cmd on PC1. Keep it next to this file.
set SSL_CERT_FILE=%~dp0certs.pem
if exist "%SSL_CERT_FILE%" goto start
echo Not found: "%SSL_CERT_FILE%"
echo Run make-certs.cmd on PC1 and copy certs.pem to this folder.
pause
exit /b 1

:start
start msedge --user-data-dir="%LOCALAPPDATA%\agy-edge" --proxy-server=%RELAY%
cd /d "%PROJECT%"
"%AGY%" --hub
pause
