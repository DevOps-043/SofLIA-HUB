import { reviewInApp } from '../ipc/in-app-review';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authSourceFixture } from './helpers/auth-source.fixture';
import { legacyChannelFixture, legacyHarness, legacyMocks } from './helpers/legacy-channel.fixture';
import { setAuthState } from '../main/auth-state';
import { setOrganizationContext } from '../main/organization-context';
const actor = { userId: 'usuario', organizationId: 'org' };
const routes: [string, unknown[]][] = [
  ['whatsapp:connect', []], ['whatsapp:disconnect', []], ['whatsapp:get-status', []], ['whatsapp:get-conversation-history', [{ actor, limit: 25 }]], ['whatsapp:get-conversation-history-stats', [actor]],
  ['whatsapp:set-allowed-numbers', [['5215555555555'], actor]], ['whatsapp:set-access-config', [{ actor, masterPermissions: ['files_read'] }]], ['whatsapp:set-group-config', [{ actor, groupPolicy: 'disabled' }]], ['whatsapp:set-personalization', [{ actor, globalPersonalization: { displayName: 'Prueba' } }]], ['whatsapp:set-api-key', ['clave-ficticia-solo-prueba']],
  ['telegram:get-status', []], ['telegram:update-config', [{ enabled: false }]], ['telegram:test-connection', []], ['telegram:send-message', ['-10012345', 'Prueba']], ['telegram:list-recent-chats', []],
];
let f: ReturnType<typeof legacyChannelFixture>;
beforeEach(() => { f = legacyChannelFixture(); });
describe('Quince rutas heredadas activas', () => {
  it.each(routes)('conserva operación válida %s', async (channel, args) => expect(await f.call(channel, ...args)).toMatchObject({ success: true }));
  it.each(routes)('rechaza fuente ajena %s', async (channel, args) => { expect(await legacyHarness._getHandler(channel)(authSourceFixture().event, ...args)).toMatchObject({ success: false }); expect(legacyMocks.user).not.toHaveBeenCalled(); });
  it.each(routes)('member no administra transporte global %s', async (channel, args) => { legacyMocks.memberships.mockReturnValue({ data: [{ organization_id: 'org', role: 'member', status: 'active' }], error: null }); expect(await f.call(channel, ...args)).toMatchObject({ success: false }); expect(f.wa.connect).not.toHaveBeenCalled(); expect(f.telegram.sendMessage).not.toHaveBeenCalled(); expect(reviewInApp).not.toHaveBeenCalled(); });
  it('no inicializa agente si falla persistir la clave', async () => { f.wa.saveApiKey.mockRejectedValueOnce(new Error('clave-ficticia-no-publicar')); const reply = await f.call('whatsapp:set-api-key', 'otra-clave-ficticia'); expect(reply.success).toBe(false); expect(f.init).not.toHaveBeenCalled(); expect(JSON.stringify(reply)).not.toContain('clave-ficticia'); });
  it('no activa agente si cambia sesión tras persistir', async () => { f.wa.saveApiKey.mockImplementationOnce(async () => { setAuthState({ authenticated: false, userId: null }); }); expect(await f.call('whatsapp:set-api-key', 'otra-clave-ficticia')).toMatchObject({ success: false }); expect(f.init).not.toHaveBeenCalled(); });
  it('actor falso no alcanza consulta ni configuración', async () => { expect(await f.call('whatsapp:set-group-config', { actor: { userId: 'otro' }, groupPolicy: 'open' })).toMatchObject({ success: false }); expect(legacyMocks.user).not.toHaveBeenCalled(); expect(f.wa.setGroupConfig).not.toHaveBeenCalled(); });
  it('cancelar aprobación conserva la conexión e impide el envío', async () => { vi.mocked(reviewInApp).mockResolvedValue({ response: 0, checkboxChecked: false }); expect(await f.call('whatsapp:disconnect')).toMatchObject({ success: false }); expect(await f.call('telegram:send-message', '-12345', 'Prueba')).toMatchObject({ success: false }); expect(f.wa.disconnect).not.toHaveBeenCalled(); expect(f.telegram.sendMessage).not.toHaveBeenCalled(); });
  it('se revalida rol tras aprobación', async () => { vi.mocked(reviewInApp).mockImplementationOnce(async () => { legacyMocks.memberships.mockReturnValue({ data: [{ organization_id: 'org', role: 'member', status: 'active' }], error: null }); return { response: 1, checkboxChecked: false }; }); expect(await f.call('whatsapp:disconnect')).toMatchObject({ success: false }); expect(f.wa.disconnect).not.toHaveBeenCalled(); });
  it('comparten aprobación entre canales antiguos y nuevos', async () => {
    let finish!: (v: { response: number; checkboxChecked: boolean }) => void; vi.mocked(reviewInApp).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const pending = f.call('whatsapp:disconnect'); await vi.waitFor(() => expect(reviewInApp).toHaveBeenCalled()); expect(await f.call('channels:update-policy', actor, { campaigns: { dailyLimit: 10 } })).toMatchObject({ success: false }); expect(await f.call('telegram:test-connection')).toMatchObject({ success: true }); expect(reviewInApp).toHaveBeenCalledOnce(); finish({ response: 0, checkboxChecked: false }); await pending;
  });
  it.each(['sesion', 'organizacion', 'navegacion'])('A/B/A durante consulta no revela estado: %s', async mode => {
    let finish!: (v: unknown) => void; legacyMocks.user.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })); const pending = f.call('whatsapp:get-status'); await vi.waitFor(() => expect(legacyMocks.user).toHaveBeenCalled());
    if (mode === 'sesion') { setAuthState({ authenticated: true, userId: 'otro' }); setAuthState({ authenticated: true, userId: 'usuario' }); }
    if (mode === 'organizacion') { setOrganizationContext('usuario', 'otra'); setOrganizationContext('usuario', 'org'); }
    if (mode === 'navegacion') f.hub.sender.emit('did-start-navigation', {}, 'https://ajeno.invalid', false, true);
    finish({ data: { id: 'usuario' }, error: null }); expect(await pending).toMatchObject({ success: false }); expect(f.wa.getStatus).not.toHaveBeenCalled();
  });
  it('estado público retira error privado', async () => { const wa = await f.call('whatsapp:get-status'), tg = await f.call('telegram:get-status'); expect(wa.lastDeliveryError).toBeUndefined(); expect(tg.last_error).toBeNull(); });

  it('abre la vinculación por ambas rutas y deja guardar la personalización directamente', async () => {
    expect(await f.call('whatsapp:connect')).toMatchObject({ success: true });
    expect(await f.call('channels:update-org-connection', actor, { provider: 'whatsapp', action: 'connect' })).toMatchObject({ success: true });
    expect(await f.call('whatsapp:set-personalization', { actor, globalPersonalization: { displayName: 'Prueba' } })).toMatchObject({ success: true });
    expect(f.wa.connect).toHaveBeenCalledTimes(2);
    expect(f.wa.setPersonalization).toHaveBeenCalledOnce();
    expect(reviewInApp).not.toHaveBeenCalled();
  });

  it('revoca permisos existentes directamente y confirma varias concesiones una sola vez', async () => {
    f.wa.config.masterNumber = '5215555555555';
    f.wa.config.masterPermissions = ['files_read', 'screen_view'];
    expect(await f.call('whatsapp:set-access-config', { actor, masterPermissions: ['screen_view'] })).toMatchObject({ success: true });
    expect(reviewInApp).not.toHaveBeenCalled();
    expect(f.briefing).not.toHaveBeenCalled();

    const grants = { actor, contactPermissions: { '5215555555556': ['files_read', 'screen_view'] } };
    vi.mocked(reviewInApp).mockResolvedValueOnce({ response: 0, checkboxChecked: false });
    expect(await f.call('whatsapp:set-access-config', grants)).toMatchObject({ success: false });
    expect(f.wa.setAccessConfig).toHaveBeenCalledOnce();
    expect(reviewInApp).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({
      detail: expect.stringContaining('Añadir a +5215555555556: ver archivos, ver pantalla.'),
    }));
  });

  it('revisa retirar el número maestro, abrir la whitelist y descubrir permisos de un alias', async () => {
    f.wa.config.masterNumber = '5215555555555';
    f.wa.config.allowedNumbers = ['5215555555556'];
    f.wa.config.whitelistEnabled = true;
    f.wa.config.contactPermissions = { '5215555555556': ['files_read'], '525555555556': ['screen_view'] };
    vi.mocked(reviewInApp).mockResolvedValue({ response: 0, checkboxChecked: false });
    expect(await f.call('whatsapp:set-access-config', { actor, masterNumber: null })).toMatchObject({ success: false });
    expect(await f.call('whatsapp:set-allowed-numbers', [], actor)).toMatchObject({ success: false });
    expect(await f.call('whatsapp:set-personalization', { actor, whitelistEnabled: false })).toMatchObject({ success: false });
    expect(await f.call('whatsapp:set-access-config', { actor, contactPermissions: { '5215555555556': null } })).toMatchObject({ success: false });
    expect(reviewInApp).toHaveBeenCalledTimes(4);
    expect(f.wa.setAccessConfig).not.toHaveBeenCalled();
    expect(f.wa.setAllowedNumbers).not.toHaveBeenCalled();
    expect(f.wa.setPersonalization).not.toHaveBeenCalled();
  });

  it('bloquea mutaciones solapadas y rechaza una aprobación si el estado revisado cambió', async () => {
    let finish!: (value: { response: number; checkboxChecked: boolean }) => void;
    vi.mocked(reviewInApp).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const pending = f.call('whatsapp:set-access-config', { actor, masterNumber: '5215555555555' });
    await vi.waitFor(() => expect(reviewInApp).toHaveBeenCalledOnce());
    expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'disabled' })).toMatchObject({ success: false });
    f.wa.config = { ...f.wa.config, masterPermissions: [] };
    finish({ response: 1, checkboxChecked: false });
    expect(await pending).toMatchObject({ success: false });
    expect(f.wa.setAccessConfig).not.toHaveBeenCalled();
    expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'disabled' })).toMatchObject({ success: true });
  });

  it('habilitar grupos requiere revisión y deshabilitarlos es directo', async () => {
    vi.mocked(reviewInApp).mockResolvedValueOnce({ response: 0, checkboxChecked: false });
    expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'open' })).toMatchObject({ success: false });
    expect(f.wa.setGroupConfig).not.toHaveBeenCalled();
    f.wa.config.groupPolicy = 'open';
    expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'disabled' })).toMatchObject({ success: true });
    expect(reviewInApp).toHaveBeenCalledOnce();
  });

  it('revisa los nuevos destinatarios incluso con la whitelist apagada', async () => {
    f.wa.config.allowedNumbers = ['5215555555555'];
    f.wa.config.whitelistEnabled = false;
    vi.mocked(reviewInApp).mockResolvedValueOnce({ response: 0, checkboxChecked: false });
    expect(await f.call('whatsapp:set-allowed-numbers', ['5215555555555', '5215555555556'], actor)).toMatchObject({ success: false });
    expect(f.wa.setAllowedNumbers).not.toHaveBeenCalled();
    expect(f.briefing).not.toHaveBeenCalled();
  });

  it('revisa retirar el primer contacto si cambia el destino del resumen diario', async () => {
    f.wa.config.allowedNumbers = ['5215555555555', '5215555555556'];
    f.wa.setAllowedNumbers.mockImplementationOnce(async () => {
      f.wa.config = { ...f.wa.config, allowedNumbers: ['5215555555556'] };
    });
    expect(await f.call('whatsapp:set-allowed-numbers', ['5215555555556'], actor)).toMatchObject({ success: true });
    expect(reviewInApp).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({
      detail: expect.stringContaining('+5215555555556 como destino del resumen diario'),
    }));
    expect(f.briefing).toHaveBeenCalledExactlyOnceWith({ ownerNumber: '5215555555556' });
  });
});
