import { randomUUID } from 'node:crypto';
import { WebContentsView, type BrowserWindow } from 'electron';
import { reviewDocument } from './review-document';

export const IPC_APPROVAL_MS = 120_000;
export const agentReviewOwner = Symbol('revisión de acción del agente');

export interface ReviewContent {
  title?: string;
  message: string;
  detail?: string;
  buttons: string[];
  cancelId: number;
  signal?: AbortSignal;
}

const pending = new WeakMap<BrowserWindow, { owner?: symbol; cancel(): void }>();

export function cancelInAppReview(parent: BrowserWindow, owner: symbol): void {
  const request = pending.get(parent);
  if (request?.owner === owner) request.cancel();
}

/** La decisión pertenece a contenido de main y nunca pasa por IPC del renderer. */
export async function presentReview(parent: BrowserWindow | null | undefined, input: ReviewContent, owner?: symbol): Promise<number> {
  const { signal, cancelId } = input;
  if (!parent || parent.isDestroyed() || !parent.isVisible() || parent.isMinimized() || signal?.aborted || pending.has(parent)) return cancelId;
  const bounds = parent.getContentBounds();
  if (bounds.height < 180 || bounds.width < 240) return cancelId;
  const links = input.buttons.map((_, index) => `https://soflia-review.invalid/${randomUUID()}/${index}`);
  const view = new WebContentsView({ webPreferences: {
    partition: 'soflia-review', sandbox: true, contextIsolation: true, nodeIntegration: false,
    javascript: false, devTools: false, disableDialogs: true,
  } });
  const contents = view.webContents;
  const shell = parent.webContents;
  return new Promise<number>(resolve => {
    let finished = false;
    let attached = false;
    const deadline = Date.now() + IPC_APPROVAL_MS;
    const finish = (response: number) => {
      if (finished) return;
      finished = true;
      pending.delete(parent);
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      parent.removeListener('closed', cancel);
      parent.removeListener('hide', cancel);
      parent.removeListener('minimize', cancel);
      parent.removeListener('resize', resize);
      shell.removeListener('did-start-navigation', navigation);
      shell.removeListener('render-process-gone', cancel);
      shell.removeListener('destroyed', cancel);
      try {
        const restoreFocus = attached && !contents.isDestroyed() && contents.isFocused();
        if (attached && !parent.isDestroyed()) parent.contentView.removeChildView(view);
        if (!contents.isDestroyed()) contents.close({ waitForBeforeUnload: false });
        if (restoreFocus && !parent.isDestroyed() && parent.isVisible() && !shell.isDestroyed()) shell.focus();
      } catch {
        // La ventana anfitriona puede cerrarse mientras se retira la franja.
      } finally { resolve(response); }
    };
    const cancel = () => finish(cancelId);
    const timer = setTimeout(cancel, IPC_APPROVAL_MS);
    timer.unref();
    const resize = () => {
      const { width, height } = parent.getContentBounds();
      if (width < 240 || height < 180) { cancel(); return; }
      const panelHeight = Math.min(320, Math.max(180, Math.round(height * 0.34)));
      view.setBounds({ x: 0, y: height - panelHeight, width, height: panelHeight });
    };
    const navigation = (event: { isMainFrame?: boolean; isSameDocument?: boolean }) => {
      if (event.isMainFrame !== false && !event.isSameDocument) cancel();
    };
    pending.set(parent, { owner, cancel });
    try {
      signal?.addEventListener('abort', cancel, { once: true });
      parent.once('closed', cancel);
      parent.once('hide', cancel);
      parent.once('minimize', cancel);
      parent.on('resize', resize);
      shell.on('did-start-navigation', navigation);
      shell.once('destroyed', cancel);
      shell.once('render-process-gone', cancel);
      contents.once('destroyed', cancel);
      contents.once('render-process-gone', cancel);
      contents.setWindowOpenHandler(() => ({ action: 'deny' }));
      contents.on('will-redirect', event => event.preventDefault());
      contents.on('will-navigate', event => {
        event.preventDefault();
        const response = links.indexOf(event.url);
        if (response !== -1 && attached) finish(signal?.aborted || Date.now() >= deadline ? cancelId : response);
      });
      contents.on('before-input-event', (event, key) => {
        if (key.type === 'keyDown' && key.key === 'Escape') { event.preventDefault(); cancel(); }
      });
      resize();
      void contents.loadURL(reviewDocument(input, links)).then(() => {
        if (finished) return;
        if (signal?.aborted || !parent.isVisible() || parent.isMinimized()) { cancel(); return; }
        attached = true;
        parent.contentView.addChildView(view);
        if (parent.isFocused()) contents.focus();
      }).catch(cancel);
    } catch { cancel(); }
  });
}
