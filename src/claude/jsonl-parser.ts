import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, basename } from 'path';
import { homedir } from 'os';

export interface JSONLMessage {
  type: string;
  timestamp?: string;
  cwd?: string;
  model?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
  message?: {
    model?: string;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
    };
  };
}

export interface ParsedSession {
  projectPath: string;
  projectName: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  lastModified: Date;
}

// Model pricing (per million tokens) - December 2025
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  'claude-opus-4-5-20251101': { input: 15.0, output: 75.0 },
  'claude-sonnet-4-5-20241022': { input: 3.0, output: 15.0 },
  'claude-sonnet-4-20250514': { input: 3.0, output: 15.0 },
  'claude-haiku-4-5-20241022': { input: 1.0, output: 5.0 },
};

// Model display names
const MODEL_DISPLAY_NAMES: Record<string, string> = {
  'claude-opus-4-5-20251101': 'Opus 4.5',
  'claude-sonnet-4-5-20241022': 'Sonnet 4.5',
  'claude-sonnet-4-20250514': 'Sonnet 4',
  'claude-haiku-4-5-20241022': 'Haiku 4.5',
};

export function getModelDisplayName(modelId: string): string {
  return MODEL_DISPLAY_NAMES[modelId] || modelId.split('-').slice(1, 3).join(' ');
}

export function calculateCost(modelId: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING[modelId];
  if (!pricing) return 0;

  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;

  return inputCost + outputCost;
}

function decodeProjectPath(encodedPath: string): string {
  // Claude Code encodes paths: '/' becomes '-', literal '-' becomes '--'
  // Decode: '--' back to '-' first, then '-' back to '/'

  // First, replace '--' with a placeholder
  let decoded = encodedPath.replace(/--/g, '\x00');
  // Then replace '-' with '/'
  decoded = decoded.replace(/-/g, '/');
  // Finally, replace placeholder with '-'
  decoded = decoded.replace(/\x00/g, '-');

  return decoded;
}

function getProjectName(projectPath: string): string {
  const parts = projectPath.split('/');
  return parts[parts.length - 1] || projectPath;
}

export function findMostRecentJSONL(): string | null {
  const projectsDir = join(homedir(), '.claude', 'projects');

  if (!existsSync(projectsDir)) {
    return null;
  }

  let mostRecent: { path: string; mtime: Date } | null = null;

  try {
    const entries = readdirSync(projectsDir);

    for (const entry of entries) {
      const entryPath = join(projectsDir, entry);
      const stat = statSync(entryPath);

      if (!stat.isDirectory()) continue;

      // Look for JSONL files in this directory
      const files = readdirSync(entryPath);
      for (const file of files) {
        if (!file.endsWith('.jsonl')) continue;

        const filePath = join(entryPath, file);
        const fileStat = statSync(filePath);

        if (!mostRecent || fileStat.mtime > mostRecent.mtime) {
          mostRecent = { path: filePath, mtime: fileStat.mtime };
        }
      }
    }
  } catch {
    return null;
  }

  return mostRecent?.path || null;
}

export function parseJSONLFile(filePath: string): ParsedSession | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    const lines = content.trim().split('\n');

    let model = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let projectPath = '';

    for (const line of lines) {
      if (!line.trim()) continue;

      try {
        const msg: JSONLMessage = JSON.parse(line);

        // Extract CWD for project path
        if (msg.cwd && !projectPath) {
          projectPath = msg.cwd;
        }

        // Extract model from assistant messages
        if (msg.type === 'assistant' || msg.message?.model) {
          const msgModel = msg.model || msg.message?.model;
          if (msgModel) {
            model = msgModel;
          }

          // Extract token usage
          const usage = msg.usage || msg.message?.usage;
          if (usage) {
            inputTokens += usage.input_tokens || 0;
            outputTokens += usage.output_tokens || 0;
          }
        }
      } catch {
        // Skip malformed lines
        continue;
      }
    }

    // If no project path from content, derive from file path
    if (!projectPath) {
      const dirName = basename(join(filePath, '..'));
      projectPath = decodeProjectPath(dirName);
    }

    const stat = statSync(filePath);

    return {
      projectPath,
      projectName: getProjectName(projectPath),
      model,
      inputTokens,
      outputTokens,
      lastModified: stat.mtime,
    };
  } catch {
    return null;
  }
}

export function getMostRecentSession(): ParsedSession | null {
  const jsonlPath = findMostRecentJSONL();
  if (!jsonlPath) return null;

  return parseJSONLFile(jsonlPath);
}
