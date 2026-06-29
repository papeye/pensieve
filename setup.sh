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

# Get target repo from argument (defaults to current repo via gh)
GITHUB_REPO="$1"
if [ -z "$GITHUB_REPO" ]; then
  GITHUB_REPO=$(gh repo view --json nameWithOwner -q '.nameWithOwner' 2>/dev/null) || true
  if [ -z "$GITHUB_REPO" ]; then
    echo "Usage: ./setup.sh <owner/repo>"
    echo ""
    echo "Example: ./setup.sh myusername/pensieve"
    exit 1
  fi
  echo "Detected repo: $GITHUB_REPO"
fi

# Validate the target repo exists on GitHub
if ! gh repo view "$GITHUB_REPO" &> /dev/null; then
  echo "Error: Could not access github.com/$GITHUB_REPO"
  echo "Make sure the repo exists and you have access to it."
  exit 1
fi

# Clean up template files that aren't needed in the user's pensieve
echo "Cleaning up template files from github.com/$GITHUB_REPO ..."

delete_file() {
  local file="$1"
  local sha
  sha=$(gh api "repos/$GITHUB_REPO/contents/$file" --jq '.sha' 2>/dev/null) || true
  if [ -n "$sha" ]; then
    gh api --method DELETE "repos/$GITHUB_REPO/contents/$file" \
      -f message="pensieve setup: remove template file $file" \
      -f sha="$sha" > /dev/null
    echo "  deleted $file"
  fi
}

# Recursively delete a directory (the Contents API has no directory delete).
delete_dir() {
  local dir="$1"
  local items
  items=$(gh api "repos/$GITHUB_REPO/contents/$dir" --jq '.[] | "\(.type)\t\(.path)"' 2>/dev/null) || return 0
  while IFS=$'\t' read -r type path; do
    [ -z "$path" ] && continue
    if [ "$type" = "dir" ]; then
      delete_dir "$path"
    else
      delete_file "$path"
    fi
  done <<< "$items"
}

# Delete template-only files
delete_file "setup.sh"
delete_file "pensieve.png"
delete_file "commands/pensieve-add.md"
delete_file "commands/pensieve-search.md"
delete_file "README.md"
delete_file "LICENSE"

# Delete the MCP server (template-only — users deploy it from the template repo)
delete_dir "mcp"

# Delete example memory files
echo "Removing example memories ..."
memories=$(gh api "repos/$GITHUB_REPO/contents/memories" --jq '.[].name' 2>/dev/null) || true
for file in $memories; do
  if [ "$file" != ".gitkeep" ]; then
    delete_file "memories/$file"
  fi
done

# Reset index.md to empty
echo "Resetting index ..."
index_sha=$(gh api "repos/$GITHUB_REPO/contents/index.md" --jq '.sha' 2>/dev/null) || true
cat > /tmp/pensieve_index.md << 'PENSIEVE_EOF'
# Pensieve Index

Central index of all stored memories. Each entry links to a file in `memories/` with a brief summary.

<!-- FORMAT: | filename | date | title | tags | summary | -->

| File | Date | Title | Tags | Summary |
|------|------|-------|------|---------|
PENSIEVE_EOF

if [ -n "$index_sha" ]; then
  gh api --method PUT "repos/$GITHUB_REPO/contents/index.md" \
    -f message="pensieve setup: reset index" \
    -f content="$(base64 < /tmp/pensieve_index.md)" \
    -f sha="$index_sha" > /dev/null
else
  gh api --method PUT "repos/$GITHUB_REPO/contents/index.md" \
    -f message="pensieve setup: reset index" \
    -f content="$(base64 < /tmp/pensieve_index.md)" > /dev/null
fi
echo "  index.md reset"
rm -f /tmp/pensieve_index.md

# Ensure memories/.gitkeep exists
if ! gh api "repos/$GITHUB_REPO/contents/memories/.gitkeep" &> /dev/null; then
  gh api --method PUT "repos/$GITHUB_REPO/contents/memories/.gitkeep" \
    -f message="pensieve setup: add memories/.gitkeep" \
    -f content="$(printf '' | base64)" > /dev/null
  echo "  added memories/.gitkeep"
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
echo "You can safely delete this local clone:"
echo "  cd .. && rm -rf $(basename "$SCRIPT_DIR")"
echo ""
