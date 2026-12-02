import type { Session } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { syncLiaProfile } from '../../contexts/auth/lia-profile';

const queries = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { from: queries.from } }));

const session: Session = {
  access_token: 'token-ficticio',
  refresh_token: 'refresh-ficticio',
  token_type: 'bearer',
  expires_in: 3600,
  user: {
    id: 'usuario-lia', email: 'Usuario@Example.test', aud: 'authenticated', created_at: '',
    app_metadata: {}, user_metadata: { name: 'Usuario de prueba' },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  queries.from.mockReturnValue({ update: queries.update });
  queries.update.mockReturnValue({ eq: queries.eq });
  queries.eq.mockReturnValue({ select: queries.select });
  queries.select.mockReturnValue({ maybeSingle: queries.maybeSingle });
});

afterEach(() => vi.restoreAllMocks());

describe('sincronización de perfil de Lia', () => {
  it('actualiza el perfil existente con el identificador de la sesión de Lia', async () => {
    queries.maybeSingle.mockResolvedValueOnce({ data: { id: 'usuario-lia' }, error: null });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await syncLiaProfile(session);

    expect(queries.from).toHaveBeenCalledExactlyOnceWith('profiles');
    expect(queries.update).toHaveBeenCalledExactlyOnceWith({ email: 'usuario@example.test', full_name: 'Usuario de prueba', avatar_url: null });
    expect(queries.eq).toHaveBeenCalledExactlyOnceWith('id', 'usuario-lia');
    expect(queries.select).toHaveBeenCalledExactlyOnceWith('id');
    expect(warn).not.toHaveBeenCalled();
  });

  it('mantiene la sesión disponible si Lia no devuelve un perfil actualizado', async () => {
    queries.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(syncLiaProfile(session)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledExactlyOnceWith('El perfil de Lia no está disponible para actualizar en esta sesión.');
    expect(queries.update).toHaveBeenCalledOnce();
  });
});
