#!/usr/bin/env bash
# 《晴雨之间 · Between Sun & Rain》本地启动脚本（macOS / Linux）
# 优先使用 Node.js 运行 tools/serve.mjs；没有 Node 时提示在线地址。

set -u

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]:-$0}")" >/dev/null 2>&1 && pwd)" || {
  printf '%s\n' '无法确定脚本所在目录，请在项目根目录下用 bash start-game.sh 运行。'
  exit 1
}
cd "$SCRIPT_DIR" || exit 1

PORT=4173
URL="http://127.0.0.1:${PORT}/"
ONLINE="https://qxc991.github.io/improved-game/"

printf '\n  晴雨之间 · Between Sun & Rain\n'
printf '  ----------------------------------------\n\n'

if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' '没有找到 node，无法启动本地小站。'
  printf '%s\n' '你可以直接访问在线试玩（发布地址）：'
  printf '  %s\n\n' "$ONLINE"
  printf '%s\n' '或者先安装 Node.js，再重新运行：'
  printf '%s\n' '  bash start-game.sh'
  exit 1
fi

if [ ! -f "tools/serve.mjs" ]; then
  printf '%s\n' '没有找到 tools/serve.mjs，请确认本脚本位于项目根目录。'
  printf '%s\n' "在线试玩（发布地址）：${ONLINE}"
  exit 1
fi

# 稍等片刻再用系统默认浏览器打开；没有 open / xdg-open 时忽略，网址仍会打印出来。
(
  sleep 1.6
  if command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  fi
) &

printf '%s\n' '正在启动本地小站……'
printf '本地地址：%s\n' "$URL"
printf '%s\n\n' '按 Ctrl+C 可以停止服务。'

# exec 让 node 直接接管当前终端；Ctrl+C 即可停止。
exec node tools/serve.mjs "$PORT"
