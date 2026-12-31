@echo off
rem Run on PC1. Keep this window open while PC2 is using Antigravity.
rem Change 192.168.251.1 if PC1 has a different LAN address.
rem If PC1 needs a company proxy, add this to the end of the python line:
rem   --plugins proxy.plugin.ProxyPoolPlugin --proxy-pool HOST:PORT

python -m proxy --hostname 192.168.251.1 --port 8899 --timeout 3600
pause
