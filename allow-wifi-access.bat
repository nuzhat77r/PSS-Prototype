@echo off
rem Lets other devices on the network reach the PSS screens (TCP 5173-5176). Needs administrator rights.
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
netsh advfirewall firewall delete rule name="PSS Wi-Fi access" >nul 2>&1
netsh advfirewall firewall add rule name="PSS Wi-Fi access" dir=in action=allow protocol=TCP localport=5173-5176 profile=any
echo.
echo Done: other devices on the network can now reach ports 5173-5176.
echo To undo: netsh advfirewall firewall delete rule name="PSS Wi-Fi access"
timeout /t 4 >nul
