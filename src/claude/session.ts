import { readStatusLineData, StatusLineSession, isStatusLineAvailable } from './statusline.js';
import { getMostRecentSession, ParsedSession, getModelDisplayName, calculateCost } from './jsonl-parser.js';
import { getGitBranch } from '../utils/git.js';

export interface SessionState {
  project: string;
  projectPath: string;
  branch: string;
  model: string;
  modelDisplayName: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost: number;
  startTime: Date;
  dataSource: 'statusline' | 'jsonl';
}

let sessionStartTime: Date | null = null;

export function getSessionState(): SessionState | null {
  // Initialize start time on first call
  if (!sessionStartTime) {
    sessionStartTime = new Date();
  }

  // Try statusline first (most accurate)
  if (isStatusLineAvailable()) {
    const statusData = readStatusLineData();
    if (statusData) {
      return {
        project: statusData.projectName,
        projectPath: statusData.projectPath,
        branch: getGitBranch(statusData.projectPath),
        model: statusData.model,
        modelDisplayName: statusData.modelDisplayName,
        inputTokens: statusData.inputTokens,
        outputTokens: statusData.outputTokens,
        totalTokens: statusData.inputTokens + statusData.outputTokens,
        cost: statusData.totalCost,
        startTime: sessionStartTime,
        dataSource: 'statusline',
      };
    }
  }

  // Fall back to JSONL parsing
  const jsonlSession = getMostRecentSession();
  if (jsonlSession) {
    const cost = calculateCost(
      jsonlSession.model,
      jsonlSession.inputTokens,
      jsonlSession.outputTokens
    );

    return {
      project: jsonlSession.projectName,
      projectPath: jsonlSession.projectPath,
      branch: getGitBranch(jsonlSession.projectPath),
      model: jsonlSession.model,
      modelDisplayName: getModelDisplayName(jsonlSession.model),
      inputTokens: jsonlSession.inputTokens,
      outputTokens: jsonlSession.outputTokens,
      totalTokens: jsonlSession.inputTokens + jsonlSession.outputTokens,
      cost,
      startTime: sessionStartTime,
      dataSource: 'jsonl',
    };
  }

  return null;
}

export function resetSessionStartTime(): void {
  sessionStartTime = new Date();
}

export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`;
  } else if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}K`;
  }
  return tokens.toString();
}

export function formatCost(cost: number): string {
  if (cost < 0.01) {
    return '$0.00';
  }
  return `$${cost.toFixed(2)}`;
}
