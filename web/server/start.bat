@echo off
title Shop server - keep this window open
cd /d "%~dp0"
curl -s -o nul -m 2 http://localhost:5080/api/health
if not errorlevel 1 (
  start http://localhost:5080/#db
  start http://localhost:5080
  exit /b
)
set DOTNET=dotnet
if exist "%LOCALAPPDATA%\Microsoft\dotnet\dotnet.exe" set DOTNET="%LOCALAPPDATA%\Microsoft\dotnet\dotnet.exe"
start "" /min cmd /c "timeout /t 10 >nul & start http://localhost:5080/#db & start http://localhost:5080"
%DOTNET% run
echo.
echo Server stopped.
pause
