@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Revisa la guia de preparacion de FNI.
  pause
  exit /b 1
)
node "scripts\demo\abrir-demo.mjs"
if errorlevel 1 (
  echo.
  echo La demostracion no pudo abrirse. El mensaje anterior indica que revisar.
  pause
  exit /b 1
)
if "%FNI_DEMO_NO_OPEN%"=="1" exit /b 0
if /I "%~1"=="--sin-abrir" exit /b 0
start "" "http://127.0.0.1:4318/foundation/documents"
exit /b 0
