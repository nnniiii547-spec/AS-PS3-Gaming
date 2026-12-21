@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo AS PS3 Gaming — http://localhost:8135
start "" http://localhost:8135
node server.js
pause
