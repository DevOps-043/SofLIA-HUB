import { captureAgentReview } from './computer-use/agent-review';
import { ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import type { GmailService } from './gmail-service';
import { inAppConfirmation, trustedAppCaller } from './ipc/caller-authorization';
import { gmailSendSchema } from '../src/shared/gmail-delivery';
import { GMAIL_SEND_FAILED } from './gmail/delivery';
import { registerGmailMailboxHandlers, registerGmailPlanHandlers } from './gmail';
import { createLogger } from './utils/logger';

export function registerGmailHandlers(gmailService: GmailService, getMainWindow: () => BrowserWindow | null,
  getOrbWindow: () => BrowserWindow | null = () => null): void {
  const windows = () => [getMainWindow(), getOrbWindow()];
  const confirm = inAppConfirmation('Confirmar envío de correo');
  ipcMain.handle('gmail:send', async (event: IpcMainInvokeEvent, ...args: unknown[]) => {
    const caller = trustedAppCaller(event, windows);
    try {
      caller.assert();
      if (args.length !== 1 || !caller.parent || !caller.userId) throw new Error('invalid_send');
      const params = gmailSendSchema.parse(args[0]);
      const authorization = await captureAgentReview({ ...caller, parent: caller.parent }, confirm);
      return await gmailService.sendEmail(params, { userId: caller.userId, ...authorization });
    } catch { return { success: false, error: GMAIL_SEND_FAILED }; }
    finally { caller.dispose(); }
  });
  registerGmailMailboxHandlers(gmailService, windows);
  registerGmailPlanHandlers(gmailService, windows);
  createLogger('gmail-ipc').info('Canales Gmail registrados.');
}
