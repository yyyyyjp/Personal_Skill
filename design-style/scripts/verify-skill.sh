#!/usr/bin/env bash
# 校验 design-style 技能在 WorkBuddy 用户级目录下的完整性
# 不检查上游并不存在的 README.md，也不假设 .claude/skills 布局

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

PASS=0
FAIL=0

check_file() {
  if [ -f "$1" ]; then
    echo "  [OK]   $1"
    PASS=$((PASS + 1))
  else
    echo "  [MISS] $1"
    FAIL=$((FAIL + 1))
  fi
}

check_dir() {
  if [ -d "$1" ]; then
    echo "  [OK]   $1"
    PASS=$((PASS + 1))
  else
    echo "  [MISS] $1"
    FAIL=$((FAIL + 1))
  fi
}

echo "技能目录：$SKILL_DIR"
echo
echo "1. 核心文件"
check_file "$SKILL_DIR/SKILL.md"
check_file "$SKILL_DIR/reference.md"
check_file "$SKILL_DIR/styles-mapping.json"
check_dir  "$SKILL_DIR/scripts"

echo
echo "2. 提示词"
if [ -d "$SKILL_DIR/prompts" ]; then
  COUNT=$(ls -1 "$SKILL_DIR/prompts"/*.md 2>/dev/null | wc -l | tr -d ' ')
  echo "  [OK]   prompts/ 含 $COUNT 个提示词"
  PASS=$((PASS + 1))
else
  echo "  [MISS] prompts/"
  FAIL=$((FAIL + 1))
fi

echo
echo "3. 元数据"
if [ -f "$SKILL_DIR/SKILL.md" ]; then
  if grep -q "^name: design-style" "$SKILL_DIR/SKILL.md"; then
    echo "  [OK]   name: design-style"
    PASS=$((PASS + 1))
  else
    echo "  [MISS] name 字段"
    FAIL=$((FAIL + 1))
  fi
  if grep -q "^description: " "$SKILL_DIR/SKILL.md"; then
    echo "  [OK]   description 单行存在"
    PASS=$((PASS + 1))
  else
    echo "  [MISS] description 字段"
    FAIL=$((FAIL + 1))
  fi
fi

echo
echo "4. 抽样提示词"
check_file "$SKILL_DIR/prompts/Neo-brutalism.md"
check_file "$SKILL_DIR/prompts/ModernDark.md"
check_file "$SKILL_DIR/prompts/Cyberpunk.md"

echo
echo "结果：通过 $PASS，缺失 $FAIL"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
