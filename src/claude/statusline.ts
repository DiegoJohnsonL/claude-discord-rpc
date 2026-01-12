import { readFileSync, existsSync, watchFile, unwatchFile } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

export interface StatusLineData {
  session_id?: string;
  cwd?: string;
  model?: {
    id: string;
    display_name?: string;
  };
  workspace?: {
    current_dir?: string;
    project_dir?: string;
  };
  cost?: {
    total_cost_usd?: number;
    total_duration_ms?: number;
    total_api_duration_ms?: number;
  };
  context_window?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
  };
}

export interface StatusLineSession {
  sessionId: string;
  projectPath: string;
  projectName: string;
  model: string;
  modelDisplayName: string;
  inputTokens: number;
  outputTokens: number;
  totalCost: number;
  durationMs: number;
}

const DATA_FILE = join(homedir(), '.claude', 'discord-presence-data.json');

export function readStatusLineData(): StatusLineSession | null {
  if (!existsSync(DATA_FILE)) {
    return null;
  }

  try {
    const content = readFileSync(DATA_FILE, 'utf-8');
    const data: StatusLineData = JSON.parse(content);

    const projectPath = data.workspace?.project_dir || data.cwd || '';
    const projectName = projectPath.split('/').pop() || projectPath;

    return {
      sessionId: data.session_id || '',
      projectPath,
      projectName,
      model: data.model?.id || '',
      modelDisplayName: data.model?.display_name || data.model?.id || 'Unknown',
      inputTokens: data.context_window?.total_input_tokens || 0,
      outputTokens: data.context_window?.total_output_tokens || 0,
      totalCost: data.cost?.total_cost_usd || 0,
      durationMs: data.cost?.total_duration_ms || 0,
    };
  } catch {
    return null;
  }
}

export function watchStatusLine(callback: (data: StatusLineSession | null) => void): () => void {
  const interval = 1000; // Check every second

  const checkFile = () => {
    const data = readStatusLineData();
    callback(data);
  };

  // Initial read
  checkFile();

  // Watch for changes
  if (existsSync(DATA_FILE)) {
    watchFile(DATA_FILE, { interval }, checkFile);
  }

  // Also poll in case file is created/deleted
  const pollInterval = setInterval(() => {
    if (existsSync(DATA_FILE)) {
      checkFile();
    } else {
      callback(null);
    }
  }, 3000);

  // Return cleanup function
  return () => {
    unwatchFile(DATA_FILE);
    clearInterval(pollInterval);
  };
}

export function isStatusLineAvailable(): boolean {
  return existsSync(DATA_FILE);
}
