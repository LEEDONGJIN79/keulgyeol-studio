@echo off
chcp 65001 >nul
title Keulgyeol Studio v2
if not exist "%~dp0app\python\python.exe" (
  echo.
  echo   Please unzip the whole folder first, then run this file again.
  echo.
  pause
  exit /b 1
)
"%~dp0app\python\python.exe" -X utf8 -B "%~dp0app\install.py"
echo.
pause
