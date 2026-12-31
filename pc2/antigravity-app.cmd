@echo off
rem Run on PC2 to start the Antigravity desktop app through the relay on PC1.
rem Quit Antigravity completely first. An app that is already open keeps its old settings.
set RELAY=http://192.168.251.1:8899
set APP=%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe

rem These apply only to the app started here.
rem Windows network and certificate settings are not changed.
set HTTPS_PROXY=%RELAY%
set HTTP_PROXY=%RELAY%
set NO_PROXY=localhost,127.0.0.1,192.168.251.1,192.168.251.251
set SSL_CERT_FILE=%~dp0certs.pem

if not exist "%SSL_CERT_FILE%" echo Not found: "%SSL_CERT_FILE%" & pause & exit /b 1
if not exist "%APP%" echo Not found: "%APP%" & pause & exit /b 1
start "" "%APP%" %*
