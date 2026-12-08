@echo off
title PSS - Wi-Fi mode (Inventory + Pricing + Sales)
cd /d "%~dp0"
where python >nul 2>nul || (echo Python 3.13 is not installed or not on PATH: https://www.python.org/downloads/ & pause & exit /b 1)
rem Other devices on the same Wi-Fi can open the screens; they sign in with the user/password shown below (lan_access.json).
python run_all.py --lan %*
if errorlevel 1 pause
