import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exchangeSofiaSession,
  matchesVerifiedLegacyEmail,
  readBearerToken,
  type SessionExchangeDependencies,
} from '../../../database/lia/supabase/functions/_shared/sofia-session-exchange-core';

describe('Nucleo del intercambio federado SOFIA', () => {
  let dependencies: SessionExchangeDependencies;

  beforeEach(() => {
    dependencies = {
      getSofiaIdentity: vi.fn().mockResolvedValue({
        id: 'sofia-user-1',
        email: ' TEST@SOFLIA.COM ',
        emailVerified: true,
      }),
      getLegacyEmailVerification: vi.fn().mockResolvedValue(null),
      hasActiveMembership: vi.fn().mockResolvedValue(true),
      generateOperationalAccess: vi.fn().mockResolvedValue({
        tokenHash: 'token-un-solo-uso',
        email: 'test@soflia.com',
        liaUserId: 'lia-user-1',
      }),
      recordFederatedIdentity: vi.fn().mockResolvedValue(undefined),
      ensureOperationalProfile: vi.fn().mockResolvedValue(undefined),
    };
  });

  it('AUTH-029: solo acepta el formato bearer estricto', () => {
    expect(readBearerToken('Bearer token-valido')).toBe('token-valido');
    expect(readBearerToken('Basic token-valido')).toBeNull();
    expect(readBearerToken('Bearer token con espacios')).toBeNull();
    expect(readBearerToken(null)).toBeNull();
  });

  it('registra la etapa federada sin exponer el fallo de almacenamiento al cliente', async () => {
    const reportUnavailable = vi.fn();
    vi.mocked(dependencies.recordFederatedIdentity).mockRejectedValueOnce(new Error('detalle-privado-ficticio'));
    const result = await exchangeSofiaSession('Bearer token-ficticio', { ...dependencies, reportUnavailable });
    expect(result).toEqual({ status: 503, body: { code: 'exchange_unavailable' } });
    expect(reportUnavailable).toHaveBeenCalledExactlyOnceWith('federated_identity');
    expect(dependencies.ensureOperationalProfile).not.toHaveBeenCalled();
  });

  it('AUTH-030: token ausente se niega antes de cualquier operacion administrativa', async () => {
    const result = await exchangeSofiaSession(null, dependencies);

    expect(result).toEqual({ status: 401, body: { code: 'not_authenticated' } });
    expect(dependencies.getSofiaIdentity).not.toHaveBeenCalled();
    expect(dependencies.generateOperationalAccess).not.toHaveBeenCalled();
    expect(dependencies.ensureOperationalProfile).not.toHaveBeenCalled();
  });

  it('AUTH-031: identidad valida sin membresia activa no genera acceso', async () => {
    vi.mocked(dependencies.hasActiveMembership).mockResolvedValue(false);

    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(result).toEqual({ status: 403, body: { code: 'access_denied' } });
    expect(dependencies.hasActiveMembership).toHaveBeenCalledWith('token-sofia', 'sofia-user-1');
    expect(dependencies.generateOperationalAccess).not.toHaveBeenCalled();
  });

  it('AUTH-034: un correo no verificado no puede tomar una cuenta operativa por coincidencia', async () => {
    vi.mocked(dependencies.getSofiaIdentity).mockResolvedValue({
      id: 'sofia-user-1',
      email: 'test@soflia.com',
      emailVerified: false,
    });

    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(result).toEqual({ status: 401, body: { code: 'not_authenticated' } });
    expect(dependencies.hasActiveMembership).not.toHaveBeenCalled();
    expect(dependencies.generateOperationalAccess).not.toHaveBeenCalled();
  });

  it('AUTH-037: una cuenta migrada usa evidencia legada solo para el mismo sujeto y correo', async () => {
    vi.mocked(dependencies.getSofiaIdentity).mockResolvedValue({
      id: 'sofia-user-migrated',
      email: ' MIGRADA@SOFLIA.COM ',
      emailVerified: false,
    });
    vi.mocked(dependencies.getLegacyEmailVerification).mockResolvedValue({
      id: 'sofia-user-migrated',
      email: 'migrada@soflia.com',
      emailVerified: true,
      emailVerifiedAt: '2026-05-01T12:00:00.000Z',
    });
    vi.mocked(dependencies.generateOperationalAccess).mockResolvedValue({
      tokenHash: 'token-migrado',
      email: 'migrada@soflia.com',
      liaUserId: 'lia-user-migrated',
    });

    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(dependencies.getLegacyEmailVerification).toHaveBeenCalledWith('token-sofia', 'sofia-user-migrated');
    expect(dependencies.hasActiveMembership).toHaveBeenCalledWith('token-sofia', 'sofia-user-migrated');
    expect(result).toEqual({ status: 200, body: { tokenHash: 'token-migrado' } });
  });

  it('AUTH-038: evidencia legada incompleta no permite consultar membresia ni generar acceso', async () => {
    vi.mocked(dependencies.getSofiaIdentity).mockResolvedValue({
      id: 'sofia-user-migrated',
      email: 'migrada@soflia.com',
      emailVerified: false,
    });
    vi.mocked(dependencies.getLegacyEmailVerification).mockResolvedValue({
      id: 'sofia-user-migrated',
      email: 'migrada@soflia.com',
      emailVerified: true,
      emailVerifiedAt: null,
    });

    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(result).toEqual({ status: 401, body: { code: 'not_authenticated' } });
    expect(dependencies.hasActiveMembership).not.toHaveBeenCalled();
    expect(dependencies.generateOperationalAccess).not.toHaveBeenCalled();
  });

  it('AUTH-039: la evidencia legada exige UUID, correo y marcas completas', () => {
    const complete = {
      id: 'sofia-user-migrated',
      email: ' MIGRADA@SOFLIA.COM ',
      emailVerified: true,
      emailVerifiedAt: '2026-05-01T12:00:00.000Z',
    };

    expect(matchesVerifiedLegacyEmail(complete, 'sofia-user-migrated', 'migrada@soflia.com')).toBe(true);
    expect(matchesVerifiedLegacyEmail({ ...complete, id: 'otro-id' }, 'sofia-user-migrated', 'migrada@soflia.com')).toBe(false);
    expect(matchesVerifiedLegacyEmail({ ...complete, email: 'otra@soflia.com' }, 'sofia-user-migrated', 'migrada@soflia.com')).toBe(false);
    expect(matchesVerifiedLegacyEmail({ ...complete, emailVerified: false }, 'sofia-user-migrated', 'migrada@soflia.com')).toBe(false);
    expect(matchesVerifiedLegacyEmail({ ...complete, emailVerifiedAt: null }, 'sofia-user-migrated', 'migrada@soflia.com')).toBe(false);
  });

  it('AUTH-032: emite solo el hash para el correo verificado', async () => {
    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(dependencies.getLegacyEmailVerification).not.toHaveBeenCalled();
    expect(dependencies.generateOperationalAccess).toHaveBeenCalledWith('test@soflia.com');
    expect(dependencies.recordFederatedIdentity).toHaveBeenCalledWith('sofia-user-1', 'lia-user-1');
    expect(dependencies.ensureOperationalProfile).toHaveBeenCalledExactlyOnceWith('lia-user-1', 'test@soflia.com');
    expect(result).toEqual({ status: 200, body: { tokenHash: 'token-un-solo-uso' } });
    expect(result.body).not.toHaveProperty('email');
    expect(result.body).not.toHaveProperty('userId');
  });

  it('AUTH-033: rechaza si el proveedor devuelve acceso para otro correo', async () => {
    vi.mocked(dependencies.generateOperationalAccess).mockResolvedValue({
      tokenHash: 'token-ajeno',
      email: 'otra@soflia.com',
      liaUserId: 'lia-user-1',
    });

    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(result).toEqual({ status: 503, body: { code: 'exchange_unavailable' } });
    expect(dependencies.ensureOperationalProfile).not.toHaveBeenCalled();
  });

  it('entrega la sesión si el perfil auxiliar falla y registra solamente la etapa', async () => {
    const reportUnavailable = vi.fn();
    vi.mocked(dependencies.ensureOperationalProfile).mockRejectedValue(new Error('detalle-privado-ficticio'));
    const result = await exchangeSofiaSession('Bearer token-sofia', { ...dependencies, reportUnavailable });
    expect(result).toEqual({ status: 200, body: { tokenHash: 'token-un-solo-uso' } });
    expect(reportUnavailable).toHaveBeenCalledExactlyOnceWith('lia_profile');
  });

  it('AUTH-040: un fallo al leer evidencia legada degrada sin consultar membresia', async () => {
    vi.mocked(dependencies.getSofiaIdentity).mockResolvedValue({
      id: 'sofia-user-migrated',
      email: 'migrada@soflia.com',
      emailVerified: false,
    });
    vi.mocked(dependencies.getLegacyEmailVerification).mockRejectedValue(new Error('rls_denied'));

    const result = await exchangeSofiaSession('Bearer token-sofia', dependencies);

    expect(result).toEqual({ status: 503, body: { code: 'exchange_unavailable' } });
    expect(dependencies.hasActiveMembership).not.toHaveBeenCalled();
    expect(dependencies.generateOperationalAccess).not.toHaveBeenCalled();
  });
});
