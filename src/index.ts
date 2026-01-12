#!/usr/bin/env node

import { DiscordIPC } from './discord/client.js';
import { buildPresence, buildIdlePresence } from './discord/presence.js';
import { getSessionState, SessionState } from './claude/session.js';
import { loadConfig } from './config/config.js';
import { isStatusLineAvailable } from './claude/statusline.js';

const VERSION = '1.0.0';

class ClaudeDiscordRPC {
  private discord: DiscordIPC;
  private config = loadConfig();
  private running = false;
  private pollTimer: NodeJS.Timeout | null = null;
  private lastState: SessionState | null = null;
  private connectedOnce = false;

  constructor() {
    this.discord = new DiscordIPC(
      this.config.discord.clientId,
      this.config.advanced.reconnectDelay
    );
  }

  async start(): Promise<void> {
    console.log(`Claude Discord RPC v${VERSION}`);
    console.log(`Client ID: ${this.config.discord.clientId}`);
    console.log(`Poll interval: ${this.config.advanced.pollInterval}ms`);
    console.log(`Privacy mode: ${this.config.privacy.mode}`);
    console.log('');

    // Check data sources
    if (isStatusLineAvailable()) {
      console.log('Data source: Statusline (real-time)');
    } else {
      console.log('Data source: JSONL parsing (fallback)');
      console.log('Tip: Run setup-statusline.sh for more accurate data');
    }
    console.log('');

    // Try to connect to Discord
    await this.connectToDiscord();

    // Start polling loop
    this.running = true;
    this.poll();

    // Handle graceful shutdown
    process.on('SIGINT', () => this.stop());
    process.on('SIGTERM', () => this.stop());

    console.log('Daemon running. Press Ctrl+C to stop.');
  }

  private async connectToDiscord(): Promise<void> {
    try {
      await this.discord.connect();
      this.connectedOnce = true;
      console.log('Connected to Discord');
    } catch (err) {
      if (!this.connectedOnce) {
        console.error('Failed to connect to Discord:', (err as Error).message);
        console.log('Make sure Discord is running and try again.');
        console.log('Retrying in background...');
      }
    }
  }

  private async poll(): Promise<void> {
    if (!this.running) return;

    try {
      // Ensure we're connected
      if (!this.discord.isConnected()) {
        try {
          await this.discord.connect();
          if (!this.connectedOnce) {
            this.connectedOnce = true;
            console.log('Connected to Discord');
          } else {
            console.log('Reconnected to Discord');
          }
        } catch {
          // Will retry on next poll
        }
      }

      if (this.discord.isConnected()) {
        await this.updatePresence();
      }
    } catch (err) {
      console.error('Poll error:', (err as Error).message);
    }

    // Schedule next poll
    this.pollTimer = setTimeout(() => this.poll(), this.config.advanced.pollInterval);
  }

  private async updatePresence(): Promise<void> {
    const state = getSessionState();

    // Check if state has changed
    if (this.hasStateChanged(state)) {
      this.lastState = state;

      if (state) {
        const activity = buildPresence(state, this.config);
        await this.discord.setActivity(activity);

        // Log update (only significant changes)
        console.log(
          `[${new Date().toLocaleTimeString()}] ${state.project} | ${state.modelDisplayName} | ${state.totalTokens} tokens`
        );
      } else {
        // No active session - show idle or clear
        const idleActivity = buildIdlePresence(this.config);
        await this.discord.setActivity(idleActivity);
      }
    }
  }

  private hasStateChanged(newState: SessionState | null): boolean {
    if (!this.lastState && !newState) return false;
    if (!this.lastState || !newState) return true;

    // Check for significant changes
    return (
      this.lastState.project !== newState.project ||
      this.lastState.model !== newState.model ||
      this.lastState.totalTokens !== newState.totalTokens ||
      Math.abs(this.lastState.cost - newState.cost) > 0.01
    );
  }

  async stop(): Promise<void> {
    console.log('\nShutting down...');
    this.running = false;

    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }

    try {
      await this.discord.clearActivity();
    } catch {
      // Ignore errors during shutdown
    }

    this.discord.disconnect();
    console.log('Goodbye!');
    process.exit(0);
  }
}

// Main entry point
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Claude Discord RPC v${VERSION}

Usage: claude-discord-rpc [options]

Options:
  --help, -h      Show this help message
  --version, -v   Show version number

Environment Variables:
  DISCORD_CLIENT_ID   Override the Discord application client ID

Configuration:
  Create ~/.claude/discord-rpc.yaml to customize settings.
  See the README for configuration options.
`);
    process.exit(0);
  }

  if (args.includes('--version') || args.includes('-v')) {
    console.log(VERSION);
    process.exit(0);
  }

  const daemon = new ClaudeDiscordRPC();
  await daemon.start();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
