@echo off
title PSS Sales Portal Launcher

echo ==============================================================
echo              PSS SALES PORTAL LAUNCHER
echo ==============================================================
echo.

REM Check for Node.js installation
where node >nul 2>nul
if errorlevel 1 goto NoNode

REM Check if node_modules folder exists
if not exist "node_modules\" goto InstallDeps

echo [INFO] Dependencies (node_modules) already installed.
echo.
goto StartServers

:InstallDeps
echo [INFO] node_modules folder not found. Installing dependencies...
echo This may take a moment on the first run.
echo.
call npm install
if errorlevel 1 goto InstallFailed
echo.
echo [SUCCESS] Dependencies installed successfully!
echo.
goto StartServers

:StartServers
echo [INFO] Starting Backend Database Server (JSON Server on port 3000)...
start "PSS Backend DB Server" /min cmd /k "npm run server"

echo [INFO] Starting Frontend Development Server (Vite)...
echo.
echo ==============================================================
echo   VITE DEV SERVER ACTIVE
echo   - Local URL: http://localhost:5173
echo ==============================================================
echo.

call npm run dev

echo.
echo [INFO] Frontend server stopped. Closing database server...
taskkill /FI "WINDOWTITLE eq PSS Backend DB Server*" /T /F >nul 2>nul
goto End

:NoNode
echo [ERROR] Node.js is not installed or not in your PATH.
echo Please install Node.js from https://nodejs.org/ before running this project.
echo.
pause
exit /b 1

:InstallFailed
echo.
echo [ERROR] npm install failed. Please check your internet connection and try again.
echo.
pause
exit /b 1

:End
echo Launcher finished.
pause
