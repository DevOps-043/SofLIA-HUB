import type { ComputerPermissionMode, ComputerPermissionResponse } from '../../shared/computer-permissions';

const modeListeners = new Set<(mode: ComputerPermissionMode) => void>();

export function onComputerPermissionModeChange(listener: (mode: ComputerPermissionMode) => void): () => void {
  modeListeners.add(listener);
  return () => { modeListeners.delete(listener); };
}

export function hasComputerPermissions(): boolean {
  return typeof window.computerUse?.permissionMode === 'function';
}

export async function computerPermissionMode(mode?: ComputerPermissionMode): Promise<ComputerPermissionResponse> {
  try {
    const result = await window.computerUse?.permissionMode?.(mode);
    if (!result) return { success: false, error: 'Los permisos locales no están disponibles.' };
    if (mode && result.success && result.mode) {
      for (const listener of modeListeners) listener(result.mode);
    }
    return result;
  } catch {
    return { success: false, error: 'No se pudieron consultar los permisos locales.' };
  }
}

export async function isFullComputerAccess(): Promise<boolean> {
  const permission = await computerPermissionMode();
  return permission.success && permission.mode === 'full';
}
