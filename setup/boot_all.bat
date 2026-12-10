@echo off
setlocal
cd /d "%~dp0.."
if not defined FORMPATH_WINDOW_URL set "FORMPATH_WINDOW_URL=http://localhost:5230"
start "formpath engine" cmd /k "cd /d %cd%\backend && boot_backend.bat"
start "formpath frontend" cmd /k "cd /d %cd%\frontend && boot_frontend.bat"
echo [formpath] open the window at the address the engine window prints (formpath window: open ...); engine http://127.0.0.1:8230
