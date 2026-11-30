@echo off
chcp 65001 >nul
cd /d "%~dp0"

set PORT=8080
echo 啟動急診健保申覆小幫手本機預覽伺服器：http://localhost:%PORT%
echo 按 Ctrl+C 即可停止伺服器。

start "" http://localhost:%PORT%
python -m http.server %PORT% --bind 127.0.0.1
pause
