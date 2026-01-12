import { platform, arch } from 'os';

export type Platform = 'darwin' | 'linux' | 'win32' | 'unknown';
export type Architecture = 'x64' | 'arm64' | 'unknown';

export function getPlatform(): Platform {
  const p = platform();
  if (p === 'darwin' || p === 'linux' || p === 'win32') {
    return p;
  }
  return 'unknown';
}

export function getArchitecture(): Architecture {
  const a = arch();
  if (a === 'x64' || a === 'arm64') {
    return a;
  }
  return 'unknown';
}

export function getPlatformInfo(): { platform: Platform; arch: Architecture } {
  return {
    platform: getPlatform(),
    arch: getArchitecture(),
  };
}

export function isWindows(): boolean {
  return platform() === 'win32';
}

export function isMacOS(): boolean {
  return platform() === 'darwin';
}

export function isLinux(): boolean {
  return platform() === 'linux';
}
