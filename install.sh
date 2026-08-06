#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SOURCE_CLAUDE="$SCRIPT_DIR/.claude"
SOURCE_CURSOR="$SCRIPT_DIR/.cursor"
SOURCE_CODEX="$SCRIPT_DIR/.codex"
TARGET_CLAUDE_GLOBAL="$HOME/.claude"
TARGET_CURSOR_GLOBAL="$HOME/.cursor"
TARGET_CODEX_GLOBAL="$HOME/.codex"

echo "Installing AI agent code-base configs..."

# Copy claude-dashboard.local.json and setting.json to ~/.claude/
mkdir -p "$TARGET_CLAUDE_GLOBAL"
cp "$SOURCE_CLAUDE/claude-dashboard.local.json" "$TARGET_CLAUDE_GLOBAL/"
cp "$SOURCE_CLAUDE/setting.json" "$TARGET_CLAUDE_GLOBAL/"
echo "  Copied claude-dashboard.local.json -> $TARGET_CLAUDE_GLOBAL/"
echo "  Copied setting.json -> $TARGET_CLAUDE_GLOBAL/"

# Copy skills/ to ~/.claude/skills/ (preserve folder structure)
mkdir -p "$TARGET_CLAUDE_GLOBAL/skills"
rsync -a --exclude '.DS_Store' --exclude '.env' --exclude '.venv' "$SOURCE_CLAUDE/skills/" "$TARGET_CLAUDE_GLOBAL/skills/"
echo "  Copied Claude skills/ -> $TARGET_CLAUDE_GLOBAL/skills/"

# Copy Cursor skills to ~/.cursor/skills/ (preserve folder structure)
mkdir -p "$TARGET_CURSOR_GLOBAL/skills"
rsync -a --exclude '.DS_Store' --exclude '.env' --exclude '.venv' "$SOURCE_CURSOR/skills/" "$TARGET_CURSOR_GLOBAL/skills/"
echo "  Copied Cursor skills/ -> $TARGET_CURSOR_GLOBAL/skills/"

# Copy Codex skills to ~/.codex/skills/ (preserve folder structure)
mkdir -p "$TARGET_CODEX_GLOBAL"
mkdir -p "$TARGET_CODEX_GLOBAL/skills"
rsync -a --exclude '.DS_Store' --exclude '.env' --exclude '.venv' "$SOURCE_CODEX/skills/" "$TARGET_CODEX_GLOBAL/skills/"
echo "  Copied Codex skills/ -> $TARGET_CODEX_GLOBAL/skills/"

# Copy Codex global instructions to ~/.codex/AGENTS.md
cp "$SOURCE_CODEX/AGENTS.md" "$TARGET_CODEX_GLOBAL/AGENTS.md"
echo "  Copied Codex AGENTS.md -> $TARGET_CODEX_GLOBAL/AGENTS.md"

echo "Done."
echo ""
echo "Project instruction files are not installed automatically."
echo "Copy them into each actual project root when needed:"
echo "  Claude: mkdir -p <project-root>/.claude && cp \"$SOURCE_CLAUDE/CLAUDE.md\" <project-root>/.claude/CLAUDE.md"
echo "  Cursor: mkdir -p <project-root>/.cursor && cp \"$SOURCE_CURSOR/AGENTS.md\" <project-root>/.cursor/AGENTS.md"
echo "  Codex:  cp \"$SOURCE_CODEX/AGENTS.md\" <project-root>/AGENTS.md"
