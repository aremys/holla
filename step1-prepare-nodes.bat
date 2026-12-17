@echo off
title Holla setup: step 1
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again. & pause & exit /b)
node setup\1-prepare-nodes.js
pause
