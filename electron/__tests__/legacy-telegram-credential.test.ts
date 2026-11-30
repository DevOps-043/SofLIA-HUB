import { describe, expect, it, vi } from 'vitest';
import { communicationConnection, communicationConnectionPreview } from '../communication-hub/ipc-contract';
import { TelegramService } from '../telegram/service';
import { saveTelegramState } from '../telegram/state';
import { callTelegramApi } from '../telegram/api';

vi.mock('../telegram/state', async importOriginal => ({
  ...await importOriginal<typeof import('../telegram/state')>(),
  saveTelegramState: vi.fn(),
}));
vi.mock('../telegram/api', async importOriginal => ({
  ...await importOriginal<typeof import('../telegram/api')>(),
  callTelegramApi: vi.fn(),
}));
describe('Eliminación de credenciales de Telegram', () => {
  it('sólo permite vaciar la clave cuando se deshabilita y describe la eliminación', () => {
    const update = communicationConnection({ provider: 'telegram', updates: { enabled: false, bot_token: '' } });
    expect(communicationConnectionPreview(update)).toContain('[eliminar clave]');
    expect(() => communicationConnection({ provider: 'telegram', updates: { enabled: true, bot_token: '' } })).toThrow();
    expect(() => communicationConnection({ provider: 'telegram', updates: { bot_token: '' } })).toThrow();
  });
  it('oculta el valor de una clave nueva en la confirmación', () => {
    const update = communicationConnection({ provider: 'telegram', updates: { enabled: true, bot_token: 'clave-ficticia' } });
    expect(communicationConnectionPreview(update)).not.toContain('clave-ficticia');
  });

  it('una prueba de conexión pendiente no guarda datos del bot tras sustituir sus credenciales', async () => {
    const telegram = new TelegramService();
    await telegram.updateConfig({ bot_token: 'token-ficticio-a' });
    let finish!: (result: { result: { id: number } }) => void;
    vi.mocked(callTelegramApi).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const pending = telegram.testConnection();
    await telegram.updateConfig({ bot_token: 'token-ficticio-b' });

    const saves = vi.mocked(saveTelegramState).mock.calls.length;
    finish({ result: { id: 1 } });
    await expect(pending).rejects.toThrow('La configuración de Telegram cambió');
    expect(saveTelegramState).toHaveBeenCalledTimes(saves);
    expect(await telegram.getStatus()).toMatchObject({ bot: null });
  });
});
