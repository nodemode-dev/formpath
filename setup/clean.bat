@echo off
setlocal
cd /d "%~dp0.."
for %%p in (frontend\dist backend\build backend\dist-engine src-tauri\target src-tauri\gen) do if exist %%p rmdir /s /q %%p
del /q src-tauri\binaries\formpath-engine-* 2>nul
if exist src-tauri\binaries\formpath-engine-files rmdir /s /q src-tauri\binaries\formpath-engine-files
if /i "%~1"=="--all" (
  if exist frontend\node_modules rmdir /s /q frontend\node_modules
  if exist backend\venv rmdir /s /q backend\venv
)
echo [formpath] clean
