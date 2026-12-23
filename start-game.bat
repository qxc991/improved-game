@echo off
chcp 65001 >nul
setlocal EnableExtensions
title 晴雨之间 · Between Sun & Rain

rem Move to the directory that contains this script (works from any cwd / shortcut).
cd /d "%~dp0"
if errorlevel 1 goto :dir_error

set "PORT=4173"
set "URL=http://127.0.0.1:%PORT%/"
set "ONLINE=https://qxc991.github.io/improved-game/"

echo.
echo   ============================================
echo    晴雨之间 · Between Sun ^& Rain —— 本地启动
echo   ============================================
echo.

rem --- 1. Prefer Node.js: tools/serve.mjs supports audio Range requests. ---
if not exist "tools\serve.mjs" goto :try_python
where node >nul 2>nul
if errorlevel 1 goto :try_python
node --version >nul 2>nul
if errorlevel 1 goto :try_python

echo [启动中] 使用 Node.js 启动本地小站…
call :open_later
echo.
echo   本地地址：%URL%
echo   按 Ctrl+C 可以停止服务。
echo.
node tools\serve.mjs %PORT%
goto :server_ended

rem --- 2. Fallback: Python 3 (built-in http.server). ---
:try_python
where python >nul 2>nul
if errorlevel 1 goto :try_py
python --version >nul 2>nul
if errorlevel 1 goto :try_py
set "PY_CMD=python"
goto :use_python

:try_py
where py >nul 2>nul
if errorlevel 1 goto :no_runtime
py -3 --version >nul 2>nul
if errorlevel 1 goto :no_runtime
set "PY_CMD=py -3"
goto :use_python

:use_python
echo [启动中] 使用 Python 启动本地小站…
call :open_later
echo.
echo   本地地址：%URL%
echo   按 Ctrl+C 可以停止服务。
echo.
%PY_CMD% -m http.server %PORT% --bind 127.0.0.1
goto :server_ended

:server_ended
echo.
echo 本地服务已停止（或未能启动）。
echo 在线试玩（发布地址）：%ONLINE%
echo 原声带试听室（发布地址）：%ONLINE%audio.html
echo.
pause
exit /b 0

:no_runtime
echo.
echo 没有找到 Node.js 或 Python，无法启动本地服务。
echo.
echo   你仍然可以访问在线试玩（发布地址）：
echo   %ONLINE%
echo.
echo   如果想本地运行，请安装 Node.js（推荐）或 Python 3 后重新双击本脚本。
echo.
pause
exit /b 1

:dir_error
echo 无法进入脚本所在目录：%~dp0
echo 请确认整个项目文件夹完整，再重新双击本脚本。
pause
exit /b 1

rem ------------------------------------------------------------------
rem Open the default browser after a short delay without blocking the
rem server. If PowerShell is unavailable the URL above can be opened
rem by hand; failures here are intentionally ignored.
rem ------------------------------------------------------------------
:open_later
start "" /b powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Milliseconds 1600; Start-Process '%URL%'" >nul 2>nul
exit /b 0
