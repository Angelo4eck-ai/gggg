@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [!] Node.js не найден. Установите LTS-версию с https://nodejs.org и запустите снова.
  pause
  exit /b 1
)

if not exist "server\node_modules" (
  echo === Первый запуск: устанавливаю зависимости ===
  call npm run install:all || goto :err
)

if not exist "client\dist" (
  echo === Собираю интерфейс ===
  call npm run build:client || goto :err
)

echo === Запускаю мессенджер ===
call npm run desktop:dev
goto :eof

:err
echo.
echo Произошла ошибка. Прочитайте сообщение выше.
pause
exit /b 1
