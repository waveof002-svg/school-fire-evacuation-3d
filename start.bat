@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:8080
powershell -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8080
