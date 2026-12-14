@echo off
chcp 65001 >nul
title Moaz Voice
echo Starting Moaz Voice in your default browser...
start "" "%~dp0Moaz Voice.html"
echo.
echo If the app opened, you can close this window.
echo Keep "Moaz Voice.html" wherever you like - it works offline.
timeout /t 6 >nul
