@echo off
cd /d "%~dp0"

npm.cmd run migrate
if errorlevel 1 exit /b 1

"C:\Program Files\nodejs\node.exe" server.js
