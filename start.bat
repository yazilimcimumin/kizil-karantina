@echo off
chcp 65001 >nul
title KIZIL KARANTİNA - LAN Taktiksel FPS Sunucusu
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [HATA] Node.js bulunamadi! Lutfen Node.js 18+ kurun: https://nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [KIZIL KARANTINA] Bagimliliklar kuruluyor...
    call npm install
    if %errorlevel% neq 0 (
        echo [HATA] npm install basarisiz oldu.
        pause
        exit /b 1
    )
)

echo [KIZIL KARANTINA] Derleme ve LAN sunucusu baslatiliyor...
call npm start -- --build
pause
