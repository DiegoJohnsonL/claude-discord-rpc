import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

export function getGitBranch(projectPath: string): string {
  if (!projectPath || !existsSync(projectPath)) {
    return '';
  }

  // Check if it's a git repository
  const gitDir = join(projectPath, '.git');
  if (!existsSync(gitDir)) {
    return '';
  }

  try {
    const branch = execSync('git rev-parse --abbrev-ref HEAD', {
      cwd: projectPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    return branch;
  } catch {
    // Try alternative method for new repos
    try {
      const branch = execSync('git symbolic-ref --short HEAD', {
        cwd: projectPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();

      return branch;
    } catch {
      return '';
    }
  }
}

export function getGitRemoteUrl(projectPath: string): string | null {
  if (!projectPath || !existsSync(projectPath)) {
    return null;
  }

  try {
    const remoteUrl = execSync('git remote get-url origin', {
      cwd: projectPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    // Convert SSH URLs to HTTPS
    if (remoteUrl.startsWith('git@')) {
      // git@github.com:user/repo.git -> https://github.com/user/repo
      const match = remoteUrl.match(/git@([^:]+):(.+)\.git$/);
      if (match) {
        return `https://${match[1]}/${match[2]}`;
      }
      const matchNoGit = remoteUrl.match(/git@([^:]+):(.+)$/);
      if (matchNoGit) {
        return `https://${matchNoGit[1]}/${matchNoGit[2]}`;
      }
    }

    // Remove .git suffix if present
    return remoteUrl.replace(/\.git$/, '');
  } catch {
    return null;
  }
}
