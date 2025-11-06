@echo off
setlocal

REM Launch the web interface from this folder without installing anything
REM Usage: LaunchWeb.bat [index|runner|designer|quick|catalog]

set "ROOT=%~dp0.."
set "PAGE=%~1"

if /I "%PAGE%"=="" set "PAGE=index"
if /I "%PAGE%"=="home" set "PAGE=index"

if /I "%PAGE%"=="index" set "HTML=index.html"
if /I "%PAGE%"=="home" set "HTML=index.html"
if /I "%PAGE%"=="runner" set "HTML=src\pages\runner.html"
if /I "%PAGE%"=="designer" set "HTML=src\pages\designer.html"
if /I "%PAGE%"=="quick" set "HTML=src\pages\quick.html"
if /I "%PAGE%"=="catalog" set "HTML=src\pages\catalog.html"

if "%HTML%"=="" (
  echo Invalid page "%PAGE%". Valid options: index, runner, designer, quick, catalog.
  exit /b 1
)

set "TARGET=%ROOT%\%HTML%"
if not exist "%TARGET%" (
  echo File not found: "%TARGET%"
  exit /b 1
)

REM Open in the default browser
start "" "%TARGET%"
exit /b 0


