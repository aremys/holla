@echo off
title Holla app (keep this window open)
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again. & pause & exit /b)
if not exist node_modules\express call npm install
set /p INBOX_PIN=Choose a PIN for your creator inbox: 
echo.
echo Holla is running at http://localhost:3000
start "" http://localhost:3000
node server.js
pause
