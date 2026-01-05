@echo off
REM SimpleLogin Forward - Build Script for Windows
REM Packages the extension into an XPI file

setlocal enabledelayedexpansion

echo Building SimpleLogin Forward extension...

REM Check if required files exist
if not exist "manifest.json" (
  echo Error: manifest.json not found!
  exit /b 1
)

REM Remove old XPI file
if exist "simple-login-forward-thunderbird.xpi" (
  echo Removing old simple-login-forward-thunderbird.xpi...
  del /f /q "simple-login-forward-thunderbird.xpi"
)

REM Create XPI file using PowerShell
echo Creating simple-login-forward-thunderbird.xpi...
powershell -command "Compress-Archive -Path manifest.json, background.js, api\simplelogin.js, composePopup\composePopup.html, composePopup\composePopup.css, composePopup\composePopup.js, options\options.html, options\options.css, options\options.js, icons\icon16.png, icons\icon32.png, icons\icon48.png, README.md -DestinationPath simple-login-forward-thunderbird.zip -Force; if (Test-Path simple-login-forward-thunderbird.zip) { Rename-Item -Path simple-login-forward-thunderbird.zip -NewName simple-login-forward-thunderbird.xpi }"

REM Check if build was successful
if exist "simple-login-forward-thunderbird.xpi" (
  echo Build successful!
  echo Created: simple-login-forward-thunderbird.xpi
  echo.
  echo Install in Thunderbird:
  echo   Tools ^> Add-ons and Themes ^> Gear icon ^> Install Add-on From File...
) else (
  echo Build failed!
  exit /b 1
)

pause
