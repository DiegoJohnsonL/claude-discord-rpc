#!/bin/bash
# Start Claude Discord RPC daemon
# This script is called by the SessionStart hook

set -e

PLUGIN_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN_DIR="$PLUGIN_ROOT/dist"
PID_FILE="$HOME/.claude/discord-rpc.pid"
LOG_FILE="$HOME/.claude/discord-rpc.log"
SESSIONS_DIR="$HOME/.claude/discord-rpc-sessions"

# Ensure directories exist
mkdir -p "$HOME/.claude"
mkdir -p "$SESSIONS_DIR"

# Get the Claude Code session PID (parent process)
SESSION_PID="$$"
if [[ -n "$PPID" ]]; then
    SESSION_PID="$PPID"
fi

# Register this session
echo "$SESSION_PID" > "$SESSIONS_DIR/$SESSION_PID"

# Count active sessions (cleanup orphans while counting)
count_active_sessions() {
    local count=0
    for session_file in "$SESSIONS_DIR"/*; do
        [[ -f "$session_file" ]] || continue
        local pid
        pid=$(basename "$session_file")
        # Check if process is still running
        if kill -0 "$pid" 2>/dev/null; then
            count=$((count + 1))
        else
            # Orphaned session file, clean it up
            rm -f "$session_file"
        fi
    done
    echo "$count"
}

ACTIVE_SESSIONS=$(count_active_sessions)

# If daemon is already running, just exit
if [[ -f "$PID_FILE" ]]; then
    OLD_PID=$(cat "$PID_FILE")
    if kill -0 "$OLD_PID" 2>/dev/null; then
        echo "Discord RPC already running (PID: $OLD_PID, sessions: $ACTIVE_SESSIONS)"
        exit 0
    fi
fi

# Check if Node.js is available
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is required but not found" >&2
    exit 1
fi

# Check if the daemon binary exists
DAEMON="$BIN_DIR/index.js"
if [[ ! -f "$DAEMON" ]]; then
    echo "Error: Daemon not found at $DAEMON" >&2
    echo "Please build the plugin first: npm run build" >&2
    exit 1
fi

# Start the daemon in background
nohup node "$DAEMON" > "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"

echo "Discord RPC started (PID: $(cat "$PID_FILE"), sessions: $ACTIVE_SESSIONS)"
