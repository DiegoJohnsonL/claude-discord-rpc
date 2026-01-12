import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { parse as parseYAML } from 'yaml';

export interface ButtonConfig {
  label: string;
  url: string; // 'auto' to auto-detect from git remote
}

export interface Config {
  discord: {
    clientId: string;
  };
  display: {
    showProject: boolean;
    showBranch: boolean;
    showModel: boolean;
    showTokens: boolean;
    showCost: boolean;
    showElapsedTime: boolean;
    detailsFormat: string;
    stateFormat: string;
  };
  privacy: {
    mode: 'full' | 'project-only' | 'stealth';
    hideProjectNames: string[];
  };
  buttons: ButtonConfig[];
  advanced: {
    pollInterval: number;
    reconnectDelay: number;
  };
}

// Discord Application ID for Claude Discord RPC
const DEFAULT_CLIENT_ID = '1460357306364592192';

const DEFAULT_CONFIG: Config = {
  discord: {
    clientId: DEFAULT_CLIENT_ID,
  },
  display: {
    showProject: true,
    showBranch: true,
    showModel: true,
    showTokens: true,
    showCost: true,
    showElapsedTime: true,
    detailsFormat: 'Working on {project}',
    stateFormat: '{model} | {tokens} | {cost}',
  },
  privacy: {
    mode: 'full',
    hideProjectNames: [],
  },
  buttons: [],
  advanced: {
    pollInterval: 3000,
    reconnectDelay: 5000,
  },
};

const CONFIG_PATHS = [
  join(homedir(), '.claude', 'discord-rpc.yaml'),
  join(homedir(), '.claude', 'discord-rpc.yml'),
  join(homedir(), '.claude', 'discord-rpc.json'),
];

export function loadConfig(): Config {
  // Check for environment variable override for client ID
  const envClientId = process.env.DISCORD_CLIENT_ID;

  // Try to load config file
  for (const configPath of CONFIG_PATHS) {
    if (existsSync(configPath)) {
      try {
        const content = readFileSync(configPath, 'utf-8');
        let userConfig: Partial<Config>;

        if (configPath.endsWith('.json')) {
          userConfig = JSON.parse(content);
        } else {
          userConfig = parseYAML(content);
        }

        // Deep merge with defaults
        const config = deepMerge(DEFAULT_CONFIG, userConfig);

        // Environment variable takes precedence
        if (envClientId) {
          config.discord.clientId = envClientId;
        }

        return config;
      } catch (err) {
        console.error(`Error loading config from ${configPath}:`, err);
      }
    }
  }

  // Return defaults with environment override
  const config = { ...DEFAULT_CONFIG };
  if (envClientId) {
    config.discord.clientId = envClientId;
  }

  return config;
}

function deepMerge<T extends object>(target: T, source: Partial<T>): T {
  const result = { ...target };

  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      const sourceValue = source[key];
      const targetValue = target[key];

      if (
        sourceValue !== null &&
        typeof sourceValue === 'object' &&
        !Array.isArray(sourceValue) &&
        targetValue !== null &&
        typeof targetValue === 'object' &&
        !Array.isArray(targetValue)
      ) {
        (result as Record<string, unknown>)[key] = deepMerge(
          targetValue as object,
          sourceValue as object
        );
      } else if (sourceValue !== undefined) {
        (result as Record<string, unknown>)[key] = sourceValue;
      }
    }
  }

  return result;
}

export function getConfigPath(): string | null {
  for (const configPath of CONFIG_PATHS) {
    if (existsSync(configPath)) {
      return configPath;
    }
  }
  return null;
}
