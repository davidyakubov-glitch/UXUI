@echo off
chcp 65001 >nul
set "APP=%~dp0studyspace-web\index.html"
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%APP%"
) else (
  start "" "%APP%"
)
