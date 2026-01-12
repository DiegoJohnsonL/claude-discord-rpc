#!/bin/bash
# Setup statusline integration for Claude Discord RPC
# This enables real-time token and cost updates

set -e

PLUGIN_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WRAPPER_SCRIPT="$PLUGIN_ROOT/scripts/statusline-wrapper.sh"
SETTINGS_FILE="$HOME/.claude/settings.json"
BACKUP_STATUSLINE="$HOME/.claude/statusline.sh"

echo "Setting up statusline integration for Claude Discord RPC..."
echo ""

# Ensure .claude directory exists
mkdir -p "$HOME/.claude"

# Check for jq
if ! command -v jq &> /dev/null; then
    echo "Error: jq is required for this setup script" >&2
    echo "Install with: brew install jq (macOS) or apt install jq (Linux)" >&2
    exit 1
fi

# Create settings.json if it doesn't exist
if [[ ! -f "$SETTINGS_FILE" ]]; then
    echo "{}" > "$SETTINGS_FILE"
fi

# Check if statusline is already configured
CURRENT_STATUSLINE=$(jq -r '.statusLine.command // empty' "$SETTINGS_FILE" 2>/dev/null || echo "")

if [[ -n "$CURRENT_STATUSLINE" && "$CURRENT_STATUSLINE" != "$WRAPPER_SCRIPT" ]]; then
    echo "Existing statusline detected: $CURRENT_STATUSLINE"
    echo "Backing up to: $BACKUP_STATUSLINE"

    # Save the current command to the backup script
    echo "#!/bin/bash" > "$BACKUP_STATUSLINE"
    echo "# Original statusline command" >> "$BACKUP_STATUSLINE"
    echo "$CURRENT_STATUSLINE" >> "$BACKUP_STATUSLINE"
    chmod +x "$BACKUP_STATUSLINE"
fi

# Update settings.json with our wrapper
echo "Updating settings.json..."
jq --arg wrapper "$WRAPPER_SCRIPT" '.statusLine = {"command": $wrapper, "type": "command"}' \
    "$SETTINGS_FILE" > "${SETTINGS_FILE}.tmp" && mv "${SETTINGS_FILE}.tmp" "$SETTINGS_FILE"

echo ""
echo "Setup complete!"
echo ""
echo "Please restart Claude Code for changes to take effect."
echo ""
echo "The statusline wrapper will:"
echo "  1. Save session data for Discord Rich Presence"
echo "  2. Forward to any existing statusline script"
echo ""
echo "To revert, edit ~/.claude/settings.json and remove the statusLine entry."
