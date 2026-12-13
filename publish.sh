#!/usr/bin/env bash
# 一条命令完成：替换 sd5622 → 建远端仓库 → push → tag → release → topics。
# 前置：gh auth login 已登录；要发 npm 时加 --npm 且已 npm login。
#
#   ./publish.sh <github-username> [--npm] [--dry-run]
set -euo pipefail
cd "$(dirname "$0")"

sd5622_IN="${1:-}"
shift || true
WITH_NPM=0
DRY=0
for a in "$@"; do
  case "$a" in
    --npm) WITH_NPM=1 ;;
    --dry-run) DRY=1 ;;
    *) echo "未知参数: $a"; exit 2 ;;
  esac
done

die() { echo "✗ $*" >&2; exit 1; }
step() { echo; echo "▸ $*"; }

[ -n "$sd5622_IN" ] || die "用法: ./publish.sh <github-username> [--npm] [--dry-run]"

step "检查 gh 登录"
gh auth status >/dev/null 2>&1 || die "未登录 GitHub，先运行: gh auth login"
LOGIN=$(gh api user --jq .login)
[ "$LOGIN" = "$sd5622_IN" ] || echo "  注意：已登录账号是 $LOGIN，与传入的 $sd5622_IN 不同，将按 $sd5622_IN 命名仓库"

step "写入 git 提交身份"
UID_NUM=$(gh api user --jq .id)
git config user.name "$LOGIN"
git config user.email "${UID_NUM}+${LOGIN}@users.noreply.github.com"

step "替换 sd5622 占位符"
FILES=$(grep -rl 'sd5622' . --exclude-dir=.git --exclude-dir=node_modules --exclude='*.tgz' || true)
if [ -n "$FILES" ]; then
  echo "$FILES" | while read -r f; do echo "  $f"; done
  if [ "$DRY" = "0" ]; then
    echo "$FILES" | while read -r f; do sed -i "s/sd5622/$sd5622_IN/g" "$f"; done
  fi
else
  echo "  无需替换"
fi

if [ "$DRY" = "1" ]; then
  step "dry-run 结束，未做任何远端变更"
  exit 0
fi

step "提交变更"
git add -A
git diff --cached --quiet || git commit -q -m "chore: point repository metadata at $sd5622_IN"

step "创建远端仓库并推送"
if gh repo view "$sd5622_IN/env-doctor" >/dev/null 2>&1; then
  echo "  远端已存在，直接 push"
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$sd5622_IN/env-doctor.git"
  git push -u origin main
else
  gh repo create env-doctor --public --source=. --remote=origin --push \
    --description "Diagnose broken Node.js dev environments: registry, proxies, PATH drift, sandbox backends and disk pressure — with copy-paste fixes."
fi

step "仓库元数据"
gh repo edit --add-topic cli --add-topic diagnostics --add-topic nodejs \
  --add-topic npm --add-topic devtools --add-topic termux --add-topic sandbox \
  --add-topic troubleshooting 2>/dev/null || echo "  topics 设置跳过"
gh api -X PATCH "repos/$sd5622_IN/env-doctor" -f has_discussions=true >/dev/null 2>&1 || echo "  discussions 设置跳过"

step "打 tag 并发布 release"
if git rev-parse v0.1.0 >/dev/null 2>&1; then
  echo "  tag 已存在"
else
  git tag v0.1.0
  git push origin v0.1.0
fi
gh release view v0.1.0 >/dev/null 2>&1 || \
  gh release create v0.1.0 --title "v0.1.0" --notes "首次发布：7 类 20+ 项检查，零依赖，只读。"

step "npm 发布"
if [ "$WITH_NPM" = "1" ]; then
  npm whoami >/dev/null 2>&1 || die "npm 未登录，先运行: npm login（然后用 ./publish.sh $sd5622_IN --npm 重跑）"
  npm publish --access public
else
  echo "  已跳过（加 --npm 启用）"
fi

step "完成"
echo "  仓库   https://github.com/$sd5622_IN/env-doctor"
echo "  release https://github.com/$sd5622_IN/env-doctor/releases/tag/v0.1.0"
