#!/bin/bash
#
# 공통 스킬을 Claude Code / Codex / Cursor 의 전역 스킬 폴더에 심볼릭 링크로 설치한다.
#
#   skills/<이름>/              공통 원본 — 세 에이전트 모두에 링크
#   overrides/<agent>/<이름>/   해당 에이전트에만 적용되는 대체 버전
#   rules/<이름>.md             모든 프로젝트에 적용할 공통 규칙 — Claude Code 의 ~/.claude/rules 에 링크
#
# 사본을 만들지 않으므로 저장소를 수정하면 세 에이전트에 즉시 반영된다.
# 저장소에 없는 스킬(에이전트 전용)은 건드리지 않는다.
#
# 사용법:
#   ./install.sh              설치
#   ./install.sh --dry-run    수행할 작업만 출력
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
COMMON_DIR="$SCRIPT_DIR/skills"
OVERRIDE_DIR="$SCRIPT_DIR/overrides"
RULES_DIR="$SCRIPT_DIR/rules"

DRY_RUN=0
if [ "${1:-}" = "--dry-run" ]; then
  DRY_RUN=1
  echo "[dry-run] 실제로는 아무것도 변경하지 않습니다."
  echo
fi

run() {
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "        \$ $*"
  else
    "$@"
  fi
}

# 설치 대상 스킬 이름 = 공통 ∪ 해당 에이전트 오버라이드
list_names() {
  local agent="$1"
  {
    ls -1 "$COMMON_DIR" 2>/dev/null || true
    [ -d "$OVERRIDE_DIR/$agent" ] && ls -1 "$OVERRIDE_DIR/$agent" 2>/dev/null || true
  } | sort -u
}

link_skills() {
  local agent="$1"
  local target="$2/skills"
  local backup="$2/skills.backup"
  local name src dest note

  echo "  [$agent] $target"
  run mkdir -p "$target"

  while IFS= read -r name; do
    [ -n "$name" ] || continue

    if [ -d "$OVERRIDE_DIR/$agent/$name" ]; then
      src="$OVERRIDE_DIR/$agent/$name"
      note=" (override)"
    else
      src="$COMMON_DIR/$name"
      note=""
    fi
    dest="$target/$name"

    if [ -L "$dest" ]; then
      run rm "$dest"
    elif [ -e "$dest" ]; then
      # 링크가 아닌 실제 사본 — 덮어쓰기 전에 옮겨 둔다.
      run mkdir -p "$backup"
      run rm -rf "$backup/$name"
      run mv "$dest" "$backup/$name"
      echo "      ! 기존 사본 백업 -> $backup/$name"
    fi

    run ln -s "$src" "$dest"
    echo "      + $name$note"
  done < <(list_names "$agent")

  remove_broken_links "$target"
}

# 이 저장소를 가리키던 링크 중 원본이 사라진 것 정리
remove_broken_links() {
  local dest
  for dest in "$1"/*; do
    [ -L "$dest" ] || continue
    case "$(readlink "$dest")" in
      "$SCRIPT_DIR"/*)
        if [ ! -e "$dest" ]; then
          run rm "$dest"
          echo "      - 끊어진 링크 제거: $(basename "$dest")"
        fi
        ;;
    esac
  done
}

# 공통 규칙(rules/*.md)을 전역 규칙 폴더에 파일 단위로 링크한다. 저장소에 없는 규칙은 건드리지 않는다.
link_rules() {
  local target="$1/rules"
  local backup="$1/rules.backup"
  local src name dest

  echo "  [claude] $target"
  run mkdir -p "$target"
  for src in "$RULES_DIR"/*.md; do
    [ -e "$src" ] || continue
    name="$(basename "$src")"
    dest="$target/$name"
    if [ -L "$dest" ]; then
      run rm "$dest"
    elif [ -e "$dest" ]; then
      run mkdir -p "$backup"
      run mv "$dest" "$backup/$name"
      echo "      ! 기존 사본 백업 -> $backup/$name"
    fi
    run ln -s "$src" "$dest"
    echo "      + $name"
  done
  remove_broken_links "$target"
}

echo "공통 스킬 설치 (심볼릭 링크)"
echo "  원본: $COMMON_DIR"
echo
link_skills claude "$HOME/.claude"
link_skills codex  "$HOME/.codex"
link_skills cursor "$HOME/.cursor"

echo
echo "공통 규칙 설치 (심볼릭 링크)"
echo "  원본: $RULES_DIR"
echo
link_rules "$HOME/.claude"

echo
echo "에이전트 설정 파일 복사"
run mkdir -p "$HOME/.claude" "$HOME/.codex"
run cp "$SCRIPT_DIR/.claude/claude-dashboard.local.json" "$HOME/.claude/"
run cp "$SCRIPT_DIR/.claude/setting.json"                "$HOME/.claude/"
run cp "$SCRIPT_DIR/.codex/AGENTS.md"                    "$HOME/.codex/AGENTS.md"
echo "      + ~/.claude/claude-dashboard.local.json"
echo "      + ~/.claude/setting.json"
echo "      + ~/.codex/AGENTS.md"

echo
echo "완료."
echo
echo "프로젝트 지시 파일은 자동 설치하지 않습니다. 필요한 프로젝트에서 직접 복사하세요:"
echo "  Claude: mkdir -p <project>/.claude && cp \"$SCRIPT_DIR/.claude/CLAUDE.md\" <project>/.claude/CLAUDE.md"
echo "  Cursor: mkdir -p <project>/.cursor && cp \"$SCRIPT_DIR/.cursor/AGENTS.md\" <project>/.cursor/AGENTS.md"
echo "  Codex:  cp \"$SCRIPT_DIR/.codex/AGENTS.md\" <project>/AGENTS.md"
