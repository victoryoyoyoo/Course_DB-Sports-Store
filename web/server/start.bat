@echo off
if "%~1"=="open" goto open
if not "%~1"=="run" (
  start "Shop server" /min "%~f0" run
  exit /b
)
title Shop server - keep this window open
cd /d "%~dp0"
curl -s -o nul -m 5 http://localhost:5080/api/health && goto open
set DOTNET=dotnet
if exist "%LOCALAPPDATA%\Microsoft\dotnet\dotnet.exe" set DOTNET="%LOCALAPPDATA%\Microsoft\dotnet\dotnet.exe"
start "" /min "%~f0" open
%DOTNET% run
echo.
echo Server stopped.
pause
exit /b

:open
for /l %%i in (1,1,60) do (
  curl -s -o nul -m 5 http://localhost:5080/api/health && goto ready
  timeout /t 1 >nul
)
:ready
start http://localhost:5080/#db
start http://localhost:5080
exit
