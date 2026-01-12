import { Activity } from './client.js';
import { SessionState, formatTokens, formatCost } from '../claude/session.js';
import { Config } from '../config/config.js';
import { getGitRemoteUrl } from '../utils/git.js';

interface FormatContext {
  project: string;
  branch: string;
  model: string;
  tokens: string;
  cost: string;
  inputTokens: string;
  outputTokens: string;
}

function formatTemplate(template: string, context: FormatContext): string {
  return template
    .replace(/\{project\}/g, context.project)
    .replace(/\{branch\}/g, context.branch)
    .replace(/\{model\}/g, context.model)
    .replace(/\{tokens\}/g, context.tokens)
    .replace(/\{cost\}/g, context.cost)
    .replace(/\{inputTokens\}/g, context.inputTokens)
    .replace(/\{outputTokens\}/g, context.outputTokens);
}

function shouldHideProject(projectName: string, config: Config): boolean {
  return config.privacy.hideProjectNames.includes(projectName);
}

export function buildPresence(state: SessionState, config: Config): Activity {
  const { privacy, display, buttons } = config;

  // Handle privacy modes
  if (privacy.mode === 'stealth') {
    return {
      details: 'Using Claude Code',
      timestamps: display.showElapsedTime ? { start: Math.floor(state.startTime.getTime() / 1000) } : undefined,
      assets: {
        large_image: 'claude_logo',
        large_text: 'Claude Code',
      },
    };
  }

  // Check if project should be hidden
  const hideProject = shouldHideProject(state.project, config);
  const projectDisplay = hideProject ? 'Private Project' : state.project;

  // Build format context
  const context: FormatContext = {
    project: projectDisplay,
    branch: state.branch || 'main',
    model: state.modelDisplayName,
    tokens: formatTokens(state.totalTokens),
    cost: formatCost(state.cost),
    inputTokens: formatTokens(state.inputTokens),
    outputTokens: formatTokens(state.outputTokens),
  };

  // Build details line
  let details: string;
  if (privacy.mode === 'project-only' || !display.showProject) {
    details = 'Working in Claude Code';
  } else {
    details = formatTemplate(display.detailsFormat, context);

    // Add branch if enabled and available
    if (display.showBranch && state.branch && !hideProject) {
      details += ` (${state.branch})`;
    }
  }

  // Build state line
  let stateStr: string | undefined;
  if (privacy.mode !== 'project-only') {
    const parts: string[] = [];

    if (display.showModel && state.modelDisplayName) {
      parts.push(state.modelDisplayName);
    }

    if (display.showTokens && state.totalTokens > 0) {
      parts.push(`${formatTokens(state.totalTokens)} tokens`);
    }

    if (display.showCost && state.cost > 0) {
      parts.push(formatCost(state.cost));
    }

    if (parts.length > 0) {
      stateStr = parts.join(' | ');
    }
  }

  // Build activity object
  const activity: Activity = {
    details,
    state: stateStr,
    assets: {
      large_image: 'claude_logo',
      large_text: 'Claude Code',
      small_image: getModelIcon(state.model),
      small_text: state.modelDisplayName,
    },
  };

  // Add timestamps if enabled
  if (display.showElapsedTime) {
    activity.timestamps = {
      start: Math.floor(state.startTime.getTime() / 1000),
    };
  }

  // Add buttons
  if (buttons.length > 0 && !hideProject) {
    activity.buttons = buttons
      .slice(0, 2) // Discord allows max 2 buttons
      .map((btn) => ({
        label: btn.label,
        url: btn.url === 'auto' ? (getGitRemoteUrl(state.projectPath) || 'https://claude.com/code') : btn.url,
      }))
      .filter((btn) => btn.url); // Filter out buttons without URLs
  }

  return activity;
}

function getModelIcon(_modelId: string): string {
  // Using claude_logo for all models
  // Add model-specific icons (opus_icon, sonnet_icon, haiku_icon) if desired
  return 'claude_logo';
}

export function buildIdlePresence(config: Config): Activity {
  return {
    details: 'Claude Code',
    state: 'Waiting for session...',
    assets: {
      large_image: 'claude_logo',
      large_text: 'Claude Code',
    },
    timestamps: config.display.showElapsedTime
      ? { start: Math.floor(Date.now() / 1000) }
      : undefined,
  };
}
