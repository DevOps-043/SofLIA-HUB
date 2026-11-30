import type { BrowserWindow, MessageBoxOptions, MessageBoxReturnValue } from 'electron';
import { agentReviewOwner, presentReview } from './review-surface';

export async function reviewInApp(parent: BrowserWindow | null | undefined, options: MessageBoxOptions & { agentAction?: true }): Promise<MessageBoxReturnValue> {
  const buttons = options.buttons?.length ? options.buttons : ['Cerrar'];
  const response = await presentReview(parent, { ...options, buttons, cancelId: options.cancelId ?? 0 }, options.agentAction ? agentReviewOwner : undefined);
  return { response, checkboxChecked: false };
}
