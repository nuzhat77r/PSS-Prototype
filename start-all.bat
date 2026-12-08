@echo off
title PSS - Inventory + Sales
cd /d "%~dp0"
where python >nul 2>nul || (echo Python 3.13 is not installed or not on PATH: https://www.python.org/downloads/ & pause & exit /b 1)
python run_all.py %*
if errorlevel 1 pause
