import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import type { ComputerPrivilegeLevel } from '../../src/shared/computer-permissions';

/** Describe el token efectivo del proceso, sin solicitar nuevos privilegios. */
export async function readComputerPrivilegeLevel(): Promise<ComputerPrivilegeLevel> {
  if (process.platform !== 'win32') {
    if (!process.geteuid) return 'unknown';
    return process.geteuid() === 0 ? 'elevated' : 'standard';
  }
  try {
    const executable = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const script = "$p = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()); $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)";
    const { stdout } = await promisify(execFile)(executable, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true, timeout: 5_000, maxBuffer: 4_096,
    });
    const token = stdout.trim().toLowerCase();
    return token === 'true' ? 'elevated' : token === 'false' ? 'standard' : 'unknown';
  } catch {
    return 'unknown';
  }
}
