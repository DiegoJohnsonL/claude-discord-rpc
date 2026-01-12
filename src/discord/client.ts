import { Socket } from 'net';
import { join } from 'path';
import { existsSync } from 'fs';
import { randomUUID } from 'crypto';

const OPCODES = {
  HANDSHAKE: 0,
  FRAME: 1,
  CLOSE: 2,
  PING: 3,
  PONG: 4,
} as const;

export interface Activity {
  state?: string;
  details?: string;
  timestamps?: {
    start?: number;
    end?: number;
  };
  assets?: {
    large_image?: string;
    large_text?: string;
    small_image?: string;
    small_text?: string;
  };
  party?: {
    id?: string;
    size?: [number, number];
  };
  buttons?: Array<{
    label: string;
    url: string;
  }>;
}

interface RPCMessage {
  cmd: string;
  args?: Record<string, unknown>;
  evt?: string;
  data?: Record<string, unknown>;
  nonce?: string;
}

export class DiscordIPC {
  private socket: Socket | null = null;
  private clientId: string;
  private connected = false;
  private reconnecting = false;
  private reconnectDelay: number;

  constructor(clientId: string, reconnectDelay = 5000) {
    this.clientId = clientId;
    this.reconnectDelay = reconnectDelay;
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    const socketPath = this.findSocket();
    if (!socketPath) {
      throw new Error('Discord IPC socket not found. Is Discord running?');
    }

    this.socket = new Socket();

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection timeout'));
      }, 10000);

      this.socket!.on('error', (err) => {
        clearTimeout(timeout);
        this.connected = false;
        reject(err);
      });

      this.socket!.on('close', () => {
        this.connected = false;
        this.handleDisconnect();
      });

      this.socket!.connect(socketPath, async () => {
        try {
          await this.handshake();
          clearTimeout(timeout);
          this.connected = true;
          resolve();
        } catch (err) {
          clearTimeout(timeout);
          reject(err);
        }
      });
    });
  }

  private findSocket(): string | null {
    const tempDirs = this.getTempDirs();

    for (const dir of tempDirs) {
      for (let i = 0; i < 10; i++) {
        const socketPath = join(dir, `discord-ipc-${i}`);
        if (existsSync(socketPath)) {
          return socketPath;
        }
      }
    }

    return null;
  }

  private getTempDirs(): string[] {
    const dirs: string[] = [];

    // Platform-specific paths
    if (process.platform === 'darwin') {
      // macOS
      if (process.env.TMPDIR) dirs.push(process.env.TMPDIR);
      dirs.push('/tmp');
    } else if (process.platform === 'linux') {
      // Linux - check various locations including snap/flatpak
      if (process.env.XDG_RUNTIME_DIR) dirs.push(process.env.XDG_RUNTIME_DIR);
      dirs.push('/tmp');
      // Snap Discord
      dirs.push('/tmp/snap.discord');
      // Flatpak Discord
      dirs.push('/tmp/app/com.discordapp.Discord');
    } else if (process.platform === 'win32') {
      // Windows uses named pipes, handled differently
      // For now, return empty - Windows support needs different approach
    }

    return dirs.filter(Boolean);
  }

  private async handshake(): Promise<void> {
    const payload = {
      v: 1,
      client_id: this.clientId,
    };

    await this.send(OPCODES.HANDSHAKE, payload);

    return new Promise((resolve, reject) => {
      const onData = (data: Buffer) => {
        try {
          const response = this.decode(data);
          if (response.evt === 'READY') {
            this.socket?.off('data', onData);
            resolve();
          } else if (response.evt === 'ERROR') {
            this.socket?.off('data', onData);
            reject(new Error(response.data?.message as string || 'Handshake failed'));
          }
        } catch (err) {
          this.socket?.off('data', onData);
          reject(err);
        }
      };

      this.socket?.on('data', onData);
    });
  }

  async setActivity(activity: Activity): Promise<void> {
    if (!this.connected || !this.socket) {
      throw new Error('Not connected to Discord');
    }

    const payload: RPCMessage = {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity,
      },
      nonce: randomUUID(),
    };

    await this.send(OPCODES.FRAME, payload);
  }

  async clearActivity(): Promise<void> {
    if (!this.connected || !this.socket) {
      return; // Silently ignore if not connected
    }

    const payload: RPCMessage = {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: null,
      },
      nonce: randomUUID(),
    };

    await this.send(OPCODES.FRAME, payload);
  }

  private async send(opcode: number, data: unknown): Promise<void> {
    if (!this.socket) {
      throw new Error('Socket not initialized');
    }

    const json = JSON.stringify(data);
    const jsonBuffer = Buffer.from(json);

    // Create header: opcode (4 bytes) + length (4 bytes)
    const header = Buffer.alloc(8);
    header.writeUInt32LE(opcode, 0);
    header.writeUInt32LE(jsonBuffer.length, 4);

    // Combine header and payload
    const packet = Buffer.concat([header, jsonBuffer]);

    return new Promise((resolve, reject) => {
      this.socket!.write(packet, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  private decode(data: Buffer): RPCMessage {
    // Skip the 8-byte header
    const jsonStr = data.slice(8).toString();
    return JSON.parse(jsonStr);
  }

  private handleDisconnect(): void {
    if (this.reconnecting) return;
    this.reconnecting = true;

    console.log(`Discord disconnected. Reconnecting in ${this.reconnectDelay / 1000}s...`);

    setTimeout(async () => {
      this.reconnecting = false;
      try {
        await this.connect();
        console.log('Reconnected to Discord');
      } catch {
        // Will try again on next disconnect
        console.log('Failed to reconnect to Discord');
      }
    }, this.reconnectDelay);
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}
