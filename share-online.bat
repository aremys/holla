@echo off
title Holla public link (keep this window open)
cd /d "%~dp0"
echo Making a public link to your Holla app...
echo Look below for a line with https://something.trycloudflare.com and copy that address.
echo.
"tools\cloudflared.exe" tunnel --url http://localhost:3000
pause
