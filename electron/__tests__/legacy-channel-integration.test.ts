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
  it('desconecta y envía por el control manual sin revisión adicional', async () => { expect(await f.call('whatsapp:disconnect')).toMatchObject({ success: true }); expect(await f.call('telegram:send-message', '-12345', 'Prueba')).toMatchObject({ success: true }); expect(f.wa.disconnect).toHaveBeenCalledOnce(); expect(f.telegram.sendMessage).toHaveBeenCalledOnce(); expect(reviewInApp).not.toHaveBeenCalled(); });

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

  it('guarda concesiones y revocaciones de permisos directamente', async () => {
    f.wa.config.masterNumber = '5215555555555';
    f.wa.config.masterPermissions = ['files_read', 'screen_view'];
    expect(await f.call('whatsapp:set-access-config', { actor, masterPermissions: ['screen_view'] })).toMatchObject({ success: true });
    expect(reviewInApp).not.toHaveBeenCalled();
    expect(f.briefing).not.toHaveBeenCalled();

    const grants = { actor, contactPermissions: { '5215555555556': ['files_read', 'screen_view'] } };
    expect(await f.call('whatsapp:set-access-config', grants)).toMatchObject({ success: true });
    expect(await f.call('whatsapp:set-access-config', { actor, masterPermissions: ['files_read', 'screen_view', 'clipboard'] })).toMatchObject({ success: true });
    expect(f.wa.setAccessConfig).toHaveBeenCalledTimes(3);
    expect(f.wa.setAccessConfig).toHaveBeenNthCalledWith(2, { contactPermissions: grants.contactPermissions });
    expect(reviewInApp).not.toHaveBeenCalled();
  });

  it('validaciones y rol protegen el guardado directo de permisos', async () => {
    const valid = { actor, contactPermissions: { '5215555555556': ['files_read'] } };
    expect(await f.call('whatsapp:set-access-config', { ...valid, actor: { ...actor, userId: 'otro' } })).toMatchObject({ success: false });
    expect(await f.call('whatsapp:set-access-config', { actor, masterPermissions: ['permiso-inexistente'] })).toMatchObject({ success: false });
    legacyMocks.memberships.mockReturnValue({ data: [{ organization_id: 'org', role: 'member', status: 'active' }], error: null });
    expect(await f.call('whatsapp:set-access-config', valid)).toMatchObject({ success: false });
    expect(f.wa.setAccessConfig).not.toHaveBeenCalled();
    expect(reviewInApp).not.toHaveBeenCalled();
  });

  it('permite retirar el número maestro y abrir el filtro desde Ajustes', async () => { f.wa.config.masterNumber = '5215555555555'; expect(await f.call('whatsapp:set-access-config', { actor, masterNumber: null })).toMatchObject({ success: true }); expect(await f.call('whatsapp:set-personalization', { actor, whitelistEnabled: false })).toMatchObject({ success: true }); expect(reviewInApp).not.toHaveBeenCalled(); });

  it('mantiene exclusión durante una escritura de WhatsApp', async () => { let finish!: () => void; f.wa.setAccessConfig.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })); const pending = f.call('whatsapp:set-access-config', { actor, masterNumber: '5215555555555' }); await vi.waitFor(() => expect(f.wa.setAccessConfig).toHaveBeenCalledOnce()); expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'disabled' })).toMatchObject({ success: false }); finish(); expect(await pending).toMatchObject({ success: true }); expect(reviewInApp).not.toHaveBeenCalled(); });

  it('habilita y deshabilita grupos directamente', async () => { expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'open' })).toMatchObject({ success: true }); expect(await f.call('whatsapp:set-group-config', { actor, groupPolicy: 'disabled' })).toMatchObject({ success: true }); expect(reviewInApp).not.toHaveBeenCalled(); });

  it('actualiza el destino del resumen al guardar la lista', async () => { f.wa.config.allowedNumbers = ['5215555555555', '5215555555556']; f.wa.setAllowedNumbers.mockImplementationOnce(async () => { f.wa.config = { ...f.wa.config, allowedNumbers: ['5215555555556'] }; }); expect(await f.call('whatsapp:set-allowed-numbers', ['5215555555556'], actor)).toMatchObject({ success: true }); expect(f.briefing).toHaveBeenCalledExactlyOnceWith({ ownerNumber: '5215555555556' }); expect(reviewInApp).not.toHaveBeenCalled(); });
});
