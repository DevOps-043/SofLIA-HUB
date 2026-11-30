import type { BrowserWindow } from 'electron';
import { cancelInAppReview, presentReview } from '../ipc/review-surface';

const computerReview = Symbol('revisión de control del equipo');

export function cancelComputerApproval(parent: BrowserWindow): void {
  cancelInAppReview(parent, computerReview);
}

export async function showComputerApproval(parent: BrowserWindow, title: string, detail: string, assert: () => void, signal: AbortSignal): Promise<boolean> {
  assert();
  const decision = await presentReview(parent, { title, message: title, detail, buttons: ['Cancelar', 'Autorizar'], cancelId: 0, signal }, computerReview);
  if (decision !== 1 || signal.aborted) return false;
  assert();
  return true;
}
