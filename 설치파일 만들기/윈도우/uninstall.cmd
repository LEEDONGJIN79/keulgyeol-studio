@echo off
chcp 65001 >nul
title Keulgyeol Studio v2
if exist "%LOCALAPPDATA%\KeulgyeolStudio\python\python.exe" "%LOCALAPPDATA%\KeulgyeolStudio\python\python.exe" -X utf8 -B "%LOCALAPPDATA%\KeulgyeolStudio\install.py" --uninstall
echo.
pause
