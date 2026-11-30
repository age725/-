#!/usr/bin/env bash
set -euo pipefail

# 動態定位腳本所在專案根目錄
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

PORT=8080
echo "啟動急診健保申覆小幫手本機預覽伺服器：http://localhost:${PORT}"
echo "按 Ctrl+C 即可停止伺服器。"

# 自動開啟瀏覽器（macOS）
if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "http://localhost:${PORT}") &
fi

python3 -m http.server "$PORT" --bind 127.0.0.1
