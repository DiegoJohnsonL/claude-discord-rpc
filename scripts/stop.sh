#!/bin/bash
# Stop Claude Discord RPC daemon
# This script is called by the SessionEnd hook

PLUGIN_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_FILE="$HOME/.claude/discord-rpc.pid"
SESSIONS_DIR="$HOME/.claude/discord-rpc-sessions"

# Get the Claude Code session PID
SESSION_PID="$$"
if [[ -n "$PPID" ]]; then
    SESSION_PID="$PPID"
fi

# Deregister this session
rm -f "$SESSIONS_DIR/$SESSION_PID"

# Count remaining active sessions (cleanup orphans while counting)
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

# Only stop daemon if no more active sessions
if [[ "$ACTIVE_SESSIONS" -eq 0 ]]; then
    if [[ -f "$PID_FILE" ]]; then
        PID=$(cat "$PID_FILE")
        if kill -0 "$PID" 2>/dev/null; then
            kill "$PID" 2>/dev/null || true
            echo "Discord RPC stopped (PID: $PID)"
        fi
        rm -f "$PID_FILE"
    fi
else
    echo "Discord RPC still running ($ACTIVE_SESSIONS active sessions)"
fi
