#!/usr/bin/env bash
# 列出本技能可用的设计风格（按 prompts/ 目录实际文件枚举）

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PROMPTS_DIR="$SKILL_DIR/prompts"

if [ ! -d "$PROMPTS_DIR" ]; then
  echo "找不到提示词目录：$PROMPTS_DIR" >&2
  exit 1
fi

echo "提示词目录：$PROMPTS_DIR"
echo "风格总数：$(ls -1 "$PROMPTS_DIR"/*.md 2>/dev/null | wc -l | tr -d ' ')"
echo "-------------------------------------------"

for file in "$PROMPTS_DIR"/*.md; do
  [ -f "$file" ] || continue
  printf "  %s\n" "$(basename "$file" .md)"
done

echo "-------------------------------------------"
echo "用法：在对话里点名风格，例如「用 Neo-brutalism 做一个落地页」"
