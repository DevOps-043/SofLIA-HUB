import { inAppConfirmation } from '../ipc/caller-authorization';

export { trustedAppCaller as calendarCaller, IPC_APPROVAL_MS as CALENDAR_APPROVAL_MS } from '../ipc/caller-authorization';
export function calendarConfirmation() { return inAppConfirmation('Confirmar cambio en calendario'); }
