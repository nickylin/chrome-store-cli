#!/usr/bin/env bash
# Install chrome-store-cli Agent Skill for cross-project use.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/skills/chrome-store-cli"
if [[ ! -f "$SRC/SKILL.md" ]]; then
  SRC="$ROOT/.cursor/skills/chrome-store-cli"
fi

if [[ ! -f "$SRC/SKILL.md" ]]; then
  echo "Missing skill source: skills/chrome-store-cli/SKILL.md" >&2
  exit 1
fi

# Keep Cursor in-repo skill in sync when developing
mkdir -p "$ROOT/.cursor/skills/chrome-store-cli"
cp -R "$SRC/." "$ROOT/.cursor/skills/chrome-store-cli/"

install_dir() {
  local dest="$1"
  mkdir -p "$(dirname "$dest")"
  rm -rf "$dest"
  mkdir -p "$dest"
  cp -R "$SRC/." "$dest/"
  echo "Installed → $dest"
}

install_dir "$HOME/.cursor/skills/chrome-store-cli"

if [[ -d "$HOME/.agents/skills" ]]; then
  install_dir "$HOME/.agents/skills/chrome-store-cli"
  mkdir -p "$HOME/.claude/skills"
  ln -sfn "$HOME/.agents/skills/chrome-store-cli" "$HOME/.claude/skills/chrome-store-cli"
  echo "Linked    → $HOME/.claude/skills/chrome-store-cli"
fi

echo
echo "Done. Cross-project skill: chrome-store-cli"
echo "Also: npx skills add nickylin/chrome-store-cli -g -y"
echo "Or after npm publish: cws skill install"
