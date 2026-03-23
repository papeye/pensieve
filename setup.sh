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

# Get target repo from argument
GITHUB_REPO="$1"
if [ -z "$GITHUB_REPO" ]; then
  echo "Usage: ./setup.sh <owner/repo>"
  echo ""
  echo "Example: ./setup.sh myusername/pensieve"
  echo ""
  echo "The repo must already exist on GitHub (can be private)."
  exit 1
fi

# Validate the target repo exists on GitHub
if ! gh repo view "$GITHUB_REPO" &> /dev/null; then
  echo "Error: Could not access github.com/$GITHUB_REPO"
  echo "Make sure the repo exists and you have access to it."
  exit 1
fi

# Push initial pensieve content (index, memories dir, CLAUDE.md) to the target repo
echo "Pushing pensieve structure to github.com/$GITHUB_REPO ..."

push_file() {
  local file="$1"
  local content
  content=$(base64 < "$SCRIPT_DIR/$file")
  # Check if file already exists in target repo
  if gh api "repos/$GITHUB_REPO/contents/$file" &> /dev/null; then
    echo "  $file already exists, skipping"
  else
    gh api --method PUT "repos/$GITHUB_REPO/contents/$file" \
      -f message="Initialize pensieve: $file" \
      -f content="$content" > /dev/null
    echo "  $file pushed"
  fi
}

push_file "CLAUDE.md"
push_file "index.md"
push_file "memories/.gitkeep"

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
echo "You can safely delete this local clone:"
echo "  cd .. && rm -rf $(basename "$SCRIPT_DIR")"
echo ""
