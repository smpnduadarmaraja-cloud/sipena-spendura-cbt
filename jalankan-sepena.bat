@echo off
title SIPENA CBT - SMP Negeri 2 Darmaraja
cd /d "%~dp0"

echo ==================================================
echo   SIPENA CBT - Server Lokal SMP Negeri 2 Darmaraja
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js belum terpasang di komputer ini.
  echo Silakan pasang Node.js LTS terlebih dahulu dari https://nodejs.org
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo [INFO] File .env dibuat dari .env.example.
  )
)

if not exist "node_modules" (
  echo [1/3] Memasang paket aplikasi ^(pertama kali^)...
  call npm.cmd install --legacy-peer-deps
  if errorlevel 1 (
    echo [ERROR] Gagal memasang paket aplikasi.
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo [2/3] Membangun tampilan aplikasi...
  call npm.cmd run build
  if errorlevel 1 (
    echo [ERROR] Gagal membangun aplikasi.
    pause
    exit /b 1
  )
)

echo [3/3] Menjalankan server SIPENA CBT di port 3000...
echo Buka di browser server : http://localhost:3000
echo Link ujian siswa ^(LAN^): http://IP-SERVER-INI:3000/?mode=peserta
echo Jangan tutup jendela ini selama asesmen berlangsung.
echo.

call npm.cmd start
if errorlevel 1 (
  echo.
  echo [ERROR] Server berhenti karena kendala. Periksa pesan di atas.
  pause
)