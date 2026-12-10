import { afterEach, describe, expect, it, vi } from 'vitest';

const factory = vi.hoisted(() => {
  const client = { auth: { stopAutoRefresh: vi.fn(async () => {}), dispose: vi.fn(async () => {}) } };
  const create = vi.fn<(input: { fetch: typeof fetch; withUserSession?: boolean }) => { client: typeof client }>(() => ({ client }));
  return { create, client };
});
vi.mock('../supabase-client-factory', () => ({ createMainSupabaseClient: factory.create }));

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('Renovación SOFIA al abrir el Hub', () => {
  it('presta el cliente nativo al arranque y evita consumir la credencial del Hub después', async () => {
    vi.stubEnv('VITE_SOFIA_SUPABASE_URL', 'https://sofia-prueba.supabase.co');
    vi.stubEnv('VITE_SOFIA_SUPABASE_ANON_KEY', 'clave-ficticia');
    const network = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', network);
    const { assignSofiaRefreshToRenderer, discardSofiaClient, getSofiaClient } = await import('../iris/clients');
    const refresh = 'https://sofia-prueba.supabase.co/auth/v1/token?grant_type=refresh_token';
    getSofiaClient();
    const native = factory.create.mock.calls[0][0];
    expect(native.withUserSession).toBe(true);
    expect((await native.fetch(refresh, { method: 'POST' })).status).toBe(200);

    assignSofiaRefreshToRenderer();
    expect(factory.client.auth.stopAutoRefresh).toHaveBeenCalledOnce();
    expect((await native.fetch(refresh, { method: 'POST' })).status).toBe(503);
    expect(network).toHaveBeenCalledOnce();
    expect((await native.fetch('https://sofia-prueba.supabase.co/auth/v1/user')).status).toBe(200);
    expect(network).toHaveBeenCalledTimes(2);

    await discardSofiaClient();
    getSofiaClient();
    expect(factory.create.mock.calls[1][0].withUserSession).toBe(false);
  });
});
