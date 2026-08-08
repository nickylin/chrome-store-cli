#!/usr/bin/env bash
# Install chrome-store-cli Agent Skill for cross-project use.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/.cursor/skills/chrome-store-cli"

if [[ ! -f "$SRC/SKILL.md" ]]; then
  echo "Missing skill source: $SRC/SKILL.md" >&2
  exit 1
fi

install_dir() {
  local dest="$1"
  mkdir -p "$(dirname "$dest")"
  rm -rf "$dest"
  mkdir -p "$dest"
  cp -R "$SRC/." "$dest/"
  echo "Installed → $dest"
}

# Cursor personal skills (official path)
install_dir "$HOME/.cursor/skills/chrome-store-cli"

# User agents skills + Claude symlink (matches common local setup)
if [[ -d "$HOME/.agents/skills" ]]; then
  install_dir "$HOME/.agents/skills/chrome-store-cli"
  mkdir -p "$HOME/.claude/skills"
  ln -sfn "$HOME/.agents/skills/chrome-store-cli" "$HOME/.claude/skills/chrome-store-cli"
  echo "Linked    → $HOME/.claude/skills/chrome-store-cli"
fi

echo
echo "Done. Cross-project skill: chrome-store-cli"
echo "In any extension repo, ask the agent to use the chrome-store-cli skill"
echo "or mention Chrome Web Store / cws publishing."
