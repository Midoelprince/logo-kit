@echo off
set "DEST=%APPDATA%\Adobe\CEP\extensions\com.shamil.logokit"
if not exist "%~dp0plugin\CSXS\manifest.xml" (
  echo Extract the ZIP first, then run this file from the extracted folder.
  pause
  exit /b 1
)
rem Lets Illustrator load an unsigned extension, for this Windows user only.
for %%v in (10 11 12 13) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
robocopy "%~dp0plugin" "%DEST%" /MIR >nul
if errorlevel 8 (
  echo Copy failed. Close Illustrator and try again.
  pause
  exit /b 1
)
echo Installed. Restart Illustrator, then open: Window - Extensions - Logo Kit
pause
