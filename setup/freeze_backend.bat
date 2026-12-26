@echo off
setlocal
cd /d "%~dp0.."
set "ROOT=%cd%"
if not exist backend\venv\Scripts\activate.bat ( echo [formpath] engine venv missing, run formpath.bat install & exit /b 1 )
call backend\venv\Scripts\activate.bat
python -c "import PyInstaller" >nul 2>nul || ( echo [formpath] PyInstaller missing, run formpath.bat install-desktop & exit /b 1 )
if defined FORMPATH_TARGET ( set "TRIPLE=%FORMPATH_TARGET%" ) else ( for /f "tokens=2" %%t in ('rustc -vV ^| findstr /b "host:"') do set "TRIPLE=%%t" )
if not defined TRIPLE ( echo [formpath] rustc not found, install Rust or set FORMPATH_TARGET & exit /b 1 )
if not exist frontend\dist\index.html call setup\build_frontend.bat
python setup\formlink.py || exit /b 1
cd backend
if exist build\pyinstaller rmdir /s /q build\pyinstaller
if exist dist-engine rmdir /s /q dist-engine
set "WINDOWED=--noconsole"
if "%FORMPATH_ENGINE_WINDOWED%"=="0" set "WINDOWED="
pyinstaller --noconfirm --clean --onedir --contents-directory formpath-engine-files %WINDOWED% --name formpath-engine --distpath dist-engine --workpath build\pyinstaller --specpath build\pyinstaller --add-data "%ROOT%\frontend\dist;frontend_dist" --add-data "%ROOT%\THIRD-PARTY-NOTICES.txt;." --add-data "%ROOT%\setup\mcp_stdio.py;." --add-data "%ROOT%\backend\app\services\vectorimport.json;app\services" --paths "%ROOT%\backend\vendor" --hidden-import formlink.fastapi_routes --collect-submodules app --collect-submodules uvicorn --collect-submodules keyring --collect-data spellchecker --collect-submodules fontTools "%ROOT%\backend\formpath_engine.py" || exit /b 1
dist-engine\formpath-engine\formpath-engine.exe --selfcheck || exit /b 1
if not exist "%ROOT%\src-tauri\binaries" mkdir "%ROOT%\src-tauri\binaries"
copy /y dist-engine\formpath-engine\formpath-engine.exe "%ROOT%\src-tauri\binaries\formpath-engine-%TRIPLE%.exe" >nul || exit /b 1
if exist "%ROOT%\src-tauri\binaries\formpath-engine-files" rmdir /s /q "%ROOT%\src-tauri\binaries\formpath-engine-files"
xcopy /e /i /q /y dist-engine\formpath-engine\formpath-engine-files "%ROOT%\src-tauri\binaries\formpath-engine-files" >nul || exit /b 1
