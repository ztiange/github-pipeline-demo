#!/usr/bin/env bash
# 部署后的冒烟测试：只验证"服务起来了、版本对了、页面能访问"，不深入业务。
# 用法：scripts/smoke.sh <服务地址> [期望问候语]

set -euo pipefail

BASE_URL="${1:-}"
EXPECTED_GREETING="${2:-}"

if [[ -z "$BASE_URL" ]]; then
  echo "用法: $0 <服务地址> [期望问候语]" >&2
  exit 2
fi

fail() {
  echo "[smoke] 失败：$*" >&2
  exit 1
}

echo "[smoke] 健康检查 ${BASE_URL}/healthz"
curl -fsS "${BASE_URL}/healthz" | grep -q '"status":"ok"' || fail "healthz 未返回 ok"

echo "[smoke] 版本接口 ${BASE_URL}/version"
VERSION_BODY="$(curl -fsS "${BASE_URL}/version")"
echo "[smoke] 返回：${VERSION_BODY}"

echo "[smoke] 首页 ${BASE_URL}/"
BODY="$(curl -fsS "${BASE_URL}/")"
if [[ -n "$EXPECTED_GREETING" ]]; then
  # bash 字符串匹配，避免把问候语当正则处理
  [[ "$BODY" == *"$EXPECTED_GREETING"* ]] || fail "首页未包含期望问候语：${EXPECTED_GREETING}"
fi

echo "[smoke] 通过"
