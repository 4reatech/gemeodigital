@echo off
setlocal

cd /d "%~dp0"

npm.cmd run migrate
if errorlevel 1 exit /b 1

npm.cmd run seed
if errorlevel 1 exit /b 1

echo Banco preparado com migrations e seed.
