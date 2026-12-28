@echo off
setlocal
cd /d "%~dp0"
set "PY="
py -3 -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 12) else 1)" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 12) else 1)" >nul 2>nul && set "PY=python"
if not defined PY ( echo [formpath] Python 3.12 or newer is required & exit /b 1 )
if not exist venv ( %PY% -m venv venv || exit /b 1 )
if not exist venv\Scripts\activate.bat ( echo [formpath] the engine venv could not be made, delete backend\venv and run formpath.bat install again & exit /b 1 )
call venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt || exit /b 1
python ..\setup\formlink.py
