#!/usr/bin/env bash
# 部署脚本：环境名是唯一参数，其余全部来自环境变量。
# 脚本本身不区分测试环境和生产环境——"同一个脚本部署到所有环境"就落在这里。
#
# 用法：scripts/deploy.sh <环境名>
#   APP_ENV       环境名（也会由第一个参数覆盖写入）
#   APP_VERSION   版本标识，通常传提交号
#   APP_GREETING  问候语（由各环境的变量注入）
#   PORT          监听端口，默认 8080

set -euo pipefail

ENV_NAME="${1:-}"
if [[ -z "$ENV_NAME" ]]; then
  echo "用法: $0 <环境名>" >&2
  exit 2
fi

PORT="${PORT:-8080}"
LOG="${ENV_NAME}.deploy.log"
PID_FILE="${ENV_NAME}.deploy.pid"

export PORT APP_ENV="$ENV_NAME" APP_VERSION="${APP_VERSION:-dev}" APP_GREETING="${APP_GREETING:-Hello, World}"

echo "[deploy] 环境=${ENV_NAME} 版本=${APP_VERSION} 端口=${PORT} 问候语=${APP_GREETING}"

# 这里就是"部署"这一步。真实项目把它换成 scp/ssh、kubectl apply、发布到 Pages 等，
# 脚本的其余部分（等待就绪、失败退出、记录日志）不用改。
nohup node app/server.js >"$LOG" 2>&1 &
echo $! >"$PID_FILE"

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/healthz" >/dev/null 2>&1; then
    echo "[deploy] 部署完成，PID=$(cat "$PID_FILE")，日志：$LOG"
    exit 0
  fi
  sleep 0.2
done

echo "[deploy] 失败：服务在 6 秒内未就绪，日志如下" >&2
cat "$LOG" >&2
exit 1
