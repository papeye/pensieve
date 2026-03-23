#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Check gh CLI is available
if ! command -v gh &> /dev/null; then
  echo "Error: GitHub CLI (gh) is required but not installed."
  echo "Install it: https://cli.github.com"
  exit 1
fi

# Check gh is authenticated
if ! gh auth status &> /dev/null; then
  echo "Error: GitHub CLI is not authenticated. Run: gh auth login"
  exit 1
fi

# Extract GitHub owner/repo from git remote
REMOTE_URL=$(git -C "$SCRIPT_DIR" remote get-url origin 2>/dev/null)
if [ -z "$REMOTE_URL" ]; then
  echo "Error: No git remote 'origin' found. Make sure you cloned your own fork."
  exit 1
fi

GITHUB_REPO=$(echo "$REMOTE_URL" | sed -E 's|.*github\.com[:/]([^/]+/[^/.]+)(\.git)?$|\1|')
if [ -z "$GITHUB_REPO" ]; then
  echo "Error: Could not parse GitHub repo from: $REMOTE_URL"
  exit 1
fi

# Install commands globally
mkdir -p ~/.claude/commands

sed "s|{{GITHUB_REPO}}|$GITHUB_REPO|g" "$SCRIPT_DIR/commands/pensieve-add.md" > ~/.claude/commands/pensieve-add.md
sed "s|{{GITHUB_REPO}}|$GITHUB_REPO|g" "$SCRIPT_DIR/commands/pensieve-search.md" > ~/.claude/commands/pensieve-search.md

echo ""
echo "Pensieve installed! Connected to: github.com/$GITHUB_REPO"
echo ""
echo "Two new Claude Code commands are now available globally:"
echo ""
echo "  /pensieve-add [instruction]   Save a memory"
echo "  /pensieve-search [query]      Search your memories"
echo ""
echo "All data lives on GitHub — no local clone needed."
echo "You can safely delete this directory:"
echo "  rm -rf $SCRIPT_DIR"
echo ""
