import type { BrowserWindow, MessageBoxOptions, MessageBoxReturnValue } from 'electron';
import { presentReview } from './review-surface';

export async function reviewInApp(parent: BrowserWindow | null | undefined, options: MessageBoxOptions): Promise<MessageBoxReturnValue> {
  const buttons = options.buttons?.length ? options.buttons : ['Cerrar'];
  const response = await presentReview(parent, { ...options, buttons, cancelId: options.cancelId ?? 0 });
  return { response, checkboxChecked: false };
}
