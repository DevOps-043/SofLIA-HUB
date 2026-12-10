import { app, ipcMain, powerMonitor, type BrowserWindow, type WebContents, type WebFrameMain, type WebContentsView } from 'electron';
import { getAuthState, setAuthState } from './main/auth-state';
import { applyHubSession, revokeHubSession } from './main/hub-session';
import { bindOpenAIHubSession } from './openai-runtime/session-binding';
import { applySofiaSession, getSofiaSessionUserId, isSofiaMainSessionConfigured, revokeSofiaSession } from './main/sofia-session';
import { getProjectHubApiService } from './project-hub';
import { setOrganizationContext } from './main/organization-context';
import { parseAuthStatePayload } from './ipc/auth-state-contract';
import { rendererSource } from './ipc/renderer-source';
import { createLogger } from './utils/logger';
import type { AuthStatePayload, AuthStateReply } from '../src/shared/auth-state';
import { createPersistedDesktopSessionActivity } from './main/desktop-session-activity';

const log = createLogger('auth-state');
const deniedState = (): AuthStatePayload => ({ authenticated: false, userId: null });

/** Sólo el Hub publica; Hub y Orbe leen. Los getters siguen el ciclo de bootstrap. */
export function registerAuthStateHandlers(getWindow: () => BrowserWindow | null, getOrb: () => BrowserWindow | null) {
  let publication = 0;
  let sessionCleared = false;
  let expiryCleanup: Promise<unknown> | undefined;
  // Sólo un documento que haya preparado su almacenamiento puede volver a
  // publicar después de caducar. Se descartan los permisos del documento anterior.
  let prepared = new WeakSet<WebFrameMain>();
  const clearSession = async () => {
    sessionCleared = true;
    setAuthState(deniedState());
    setOrganizationContext(null, null);
    await Promise.all([revokeSofiaSession(), revokeHubSession(), getProjectHubApiService().logout()]);
  };
  const activity = createPersistedDesktopSessionActivity(() => {
    publication += 1;
    prepared = new WeakSet();
    expiryCleanup = clearSession().catch(() => log.warn('No se pudo completar la limpieza por inactividad.'));
    for (const win of [getWindow(), getOrb()]) {
      if (win && !win.isDestroyed()) win.webContents.reload();
    }
  });
  const recordActivity = () => {
    if (getAuthState().authenticated) activity.record();
  };
  app.on('web-contents-created', (_, contents) => {
    const isHubInput = () => acceptsActivity(getWindow(), contents) || acceptsActivity(getOrb(), contents);
    contents.on('before-input-event', (_, input) => {
      if (input.type === 'keyDown' && isHubInput()) recordActivity();
    });
    contents.on('before-mouse-event', (_, input) => {
      if ((input.type === 'mouseDown' || input.type === 'mouseWheel') && isHubInput()) recordActivity();
    });
  });
  const checkActivity = () => { activity.check(); };
  powerMonitor.on('resume', checkActivity);
  powerMonitor.on('suspend', activity.flush);
  app.once('will-quit', () => {
    activity.flush();
    activity.dispose();
    powerMonitor.off('resume', checkActivity);
    powerMonitor.off('suspend', activity.flush);
  });

  ipcMain.handle('auth:check-inactivity', (event, ...args: unknown[]): boolean => {
    const source = rendererSource(event.sender, event.senderFrame, () => [getWindow(), getOrb()]);
    try {
      source.assert();
      if (args.length !== 0) return false;
      const documents = prepared;
      const expired = activity.check();
      // No admitir el documento que acaba de provocar su propia recarga.
      if (event.senderFrame && documents === prepared) {
        prepared.add(event.senderFrame);
      }
      return expired;
    } catch { return false; }
    finally { source.dispose(); }
  });
  ipcMain.handle('auth:set-state', async (event, ...args: unknown[]): Promise<AuthStateReply> => {
    const source = rendererSource(event.sender, event.senderFrame, () => [getWindow()]);
    const snapshot = (): AuthStatePayload => {
      try { source.assert(); return getAuthState(); } catch { return deniedState(); }
    };
    try {
      // Antes de leer payload, estado privado o tocar cualquier servicio.
      source.assert();
      const parsed = args.length === 1 ? parseAuthStatePayload(args[0]) : null;
      if (!parsed) {
        log.warn('Payload de estado inválido; se conserva el estado actual.');
        return { ok: false, state: getAuthState(), reason: 'invalid_payload' };
      }
      const revision = ++publication;
      const current = () => { source.assert(); return revision === publication; };

      if (!parsed.authenticated) {
        await clearSession();
        return { ok: current(), state: snapshot() };
      }

      if (activity.check() && (!event.senderFrame || !prepared.has(event.senderFrame))) {
        return { ok: false, state: snapshot() };
      }
      if (expiryCleanup) await expiryCleanup;
      if (!current()) return { ok: false, state: snapshot() };

      let verifiedSofiaUserId = getSofiaSessionUserId();
      let verifiedSofiaAccessToken: string | undefined;
      let sofiaSessionRevoked = false;
      if (parsed.sofiaAccessToken && parsed.sofiaRefreshToken) {
        const result = await applySofiaSession(
          { accessToken: parsed.sofiaAccessToken, refreshToken: parsed.sofiaRefreshToken },
          parsed.userId!,
        );
        if (!current()) return { ok: false, state: snapshot() };
        verifiedSofiaUserId = result.status === 'aplicada' ? result.userId : null;
        if (result.status === 'aplicada' && result.userId === parsed.userId) verifiedSofiaAccessToken = result.accessToken;
        if (result.status !== 'aplicada') sofiaSessionRevoked = result.revoked === true;
      }

      if (!current()) return { ok: false, state: snapshot() };
      const authenticated = isSofiaMainSessionConfigured()
        ? Boolean(verifiedSofiaUserId && verifiedSofiaUserId === parsed.userId)
        : parsed.authenticated;
      const state = setAuthState({ authenticated, userId: authenticated ? parsed.userId : null });
      if (authenticated) {
        activity.authenticated(sessionCleared);
        sessionCleared = false;
      }
      setOrganizationContext(state.userId, parsed.organizationId);
      if (!authenticated && parsed.sofiaAccessToken) {
        log.warn('La sesión SOFIA publicada no pudo verificarse.');
        return { ok: false, state, reason: sofiaSessionRevoked ? 'sofia_revoked' : 'sofia_unverified' };
      }

      if (parsed.accessToken && parsed.refreshToken) {
        // Compatibilidad: sin tokens Lia el coordinador conserva su política actual.
        const hubResult = await applyHubSession({ accessToken: parsed.accessToken, refreshToken: parsed.refreshToken }, parsed.userId);
        if (!current()) return { ok: false, state: snapshot() };
        if (hubResult === 'aplicada') bindOpenAIHubSession(state.userId);
      }

      const projectHub = getProjectHubApiService();
      if (authenticated && verifiedSofiaAccessToken && projectHub.requiresSofiaExchange) {
        const exchange = await projectHub.exchangeSofiaToken(verifiedSofiaAccessToken);
        if (!current()) return { ok: false, state: snapshot() };
        if (!exchange.success) {
          const code = exchange.code;
          log.warn({ code: code && /^[A-Z][A-Z0-9_]{0,47}$/.test(code) ? code : undefined },
            'Canje SOFIA de Project Hub rechazado.');
        }
      }
      return { ok: true, state: snapshot() };
    } catch {
      log.warn('Publicación de autenticación rechazada o interrumpida.');
      return { ok: false, state: snapshot() };
    } finally { source.dispose(); }
  });

  ipcMain.handle('auth:get-state', (event, ...args: unknown[]): AuthStatePayload => {
    const source = rendererSource(event.sender, event.senderFrame, () => [getWindow(), getOrb()]);
    try {
      source.assert();
      activity.check();
      return args.length === 0 ? getAuthState() : deniedState();
    } catch { return deniedState(); }
    finally { source.dispose(); }
  });
  activity.start();
  return { isExpired: activity.check, restored: activity.authenticated, waitForExpiryCleanup: () => expiryCleanup };
}

function acceptsActivity(window: BrowserWindow | null, contents: WebContents): boolean {
  if (!window || window.isDestroyed() || !window.isVisible() || !window.isFocused()) return false;
  return window.webContents === contents ||
    window.contentView.children.some(view => (view as Partial<WebContentsView>).webContents === contents);
}
