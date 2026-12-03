@echo off
rem What If Studio launcher: runs tools\wis.py with the studio's Python environment.
setlocal
if not "%WIS_HOME%"=="" goto have
set "WIS_HOME=%USERPROFILE%\.what-if-studio"
if not exist "%WIS_HOME%\venv\Scripts\python.exe" if exist "%USERPROFILE%\.football-studio\venv\Scripts\python.exe" set "WIS_HOME=%USERPROFILE%\.football-studio"
:have
set "PY=%WIS_HOME%\venv\Scripts\python.exe"
if not exist "%PY%" (
  echo The Python environment is missing. Run install.ps1 first:
  echo   powershell -ExecutionPolicy Bypass -File "%~dp0install.ps1"
  exit /b 1
)
set "PYTHONUTF8=1"
"%PY%" "%~dp0tools\wis.py" %*
