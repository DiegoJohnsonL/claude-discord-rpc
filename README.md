# Claude Discord RPC

Customizable Discord Rich Presence for Claude Code. Show your coding session on Discord with project info, model, tokens, and cost.

## Features

- **Rich Status Display**: Project name, git branch, Claude model, token usage, and session cost
- **Configurable**: YAML configuration file for full customization
- **Privacy Modes**: Full, project-only, or stealth mode
- **Clickable Buttons**: Auto-detect repository URL or custom links
- **Custom Branding**: Use your own Discord application for custom icons
- **Multi-Session Support**: Handles multiple Claude Code sessions gracefully

## Installation

### Via Claude Code Plugin System

```bash
# Add the marketplace (if not using official)
claude plugin marketplace add DiegoJohnsonL/claude-discord-rpc-marketplace

# Install the plugin
claude plugin install claude-discord-rpc@claude-discord-rpc-marketplace
```

### Manual Installation

```bash
# Clone the repository
git clone https://github.com/DiegoJohnsonL/claude-discord-rpc.git
cd claude-discord-rpc

# Install dependencies
npm install

# Build
npm run build

# Install as local plugin
claude plugin install ./
```

## Configuration

Create `~/.claude/discord-rpc.yaml` to customize:

```yaml
# Discord Application (optional)
discord:
  clientId: "YOUR_DISCORD_APP_ID"

# Display Settings
display:
  showProject: true
  showBranch: true
  showModel: true
  showTokens: true
  showCost: true
  showElapsedTime: true
  detailsFormat: "Working on {project}"
  stateFormat: "{model} | {tokens} | {cost}"

# Privacy
privacy:
  mode: "full"  # "full", "project-only", "stealth"
  hideProjectNames: []

# Buttons (max 2)
buttons:
  - label: "View Repo"
    url: "auto"  # Auto-detect from git remote

# Advanced
advanced:
  pollInterval: 3000
  reconnectDelay: 5000
```

### Environment Variables

- `DISCORD_CLIENT_ID`: Override the Discord application client ID

## Setting Up Statusline Integration (Recommended)

For more accurate real-time data, run the setup script:

```bash
~/.claude/plugins/cache/*/claude-discord-rpc/*/scripts/setup-statusline.sh
```

Or manually, if installed locally:

```bash
./scripts/setup-statusline.sh
```

This hooks into Claude Code's statusline for accurate token and cost tracking.

## Creating Your Own Discord Application

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application
3. Upload assets (Rich Presence → Art Assets):
   - `claude_logo` - Main logo
   - `opus_icon` - Opus model icon
   - `sonnet_icon` - Sonnet model icon
   - `haiku_icon` - Haiku model icon
4. Copy the Application ID
5. Set in config or environment: `DISCORD_CLIENT_ID=your_app_id`

## Privacy Modes

- **full**: Shows everything - project, branch, model, tokens, cost
- **project-only**: Shows project name only, hides tokens/cost
- **stealth**: Just shows "Using Claude Code" with no details

## How It Works

1. Claude Code triggers `SessionStart` hook → daemon starts
2. Daemon connects to Discord via IPC socket
3. Daemon polls Claude Code session data (statusline or JSONL files)
4. Updates Discord presence with current session info
5. Claude Code triggers `SessionEnd` hook → daemon stops when last session ends

## Troubleshooting

### Discord not showing status

1. Make sure Discord is running
2. Check that "Display current activity" is enabled in Discord settings
3. Look at logs: `cat ~/.claude/discord-rpc.log`

### "Not connected to Discord" error

Discord IPC socket not found. Make sure Discord desktop app is running.

### Inaccurate token/cost data

Run the statusline setup script for real-time accurate data:
```bash
./scripts/setup-statusline.sh
```

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build
npm run build

# Type check
npm run typecheck
```

## License

MIT

## Credits

Inspired by [cc-discord-presence](https://github.com/tsanva/cc-discord-presence) by tsanva.
