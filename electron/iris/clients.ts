/**
 * Clientes Supabase (IRIS y SOFIA) — único punto de creación.
 *
 * Carga `.env` desde la raíz del proyecto al primer uso. Memoiza ambos
 * clientes para evitar re-instanciación en cada llamada. Si las credenciales
 * faltan, devuelve `null` y deja que el caller decida qué hacer.
 */

import { app } from 'electron';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { createMainSupabaseClient } from '../supabase-client-factory';
import { createIrisProjectFetch } from './project-session-fetch';
import { getOrganizationContext } from '../main/organization-context';
import { createSupabaseFetch } from '../../src/shared/supabase-http';

const envPath = path.join(app.getAppPath(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const IRIS_URL = process.env.VITE_IRIS_SUPABASE_URL || '';
const IRIS_KEY = process.env.VITE_IRIS_SUPABASE_ANON_KEY || '';
const SOFIA_URL = process.env.VITE_SOFIA_SUPABASE_URL || '';
const SOFIA_KEY = process.env.VITE_SOFIA_SUPABASE_ANON_KEY || '';

let irisSupa: SupabaseClient | null = null;
let sofiaSupa: SupabaseClient | null = null;
let sofiaRendererOwnsRefresh = false;
const fetchSofia = createSupabaseFetch({ serviceName: 'SOFIA-Main' });

export function assignSofiaRefreshToRenderer(): void {
  if (sofiaRendererOwnsRefresh) return;
  sofiaRendererOwnsRefresh = true;
  void sofiaSupa?.auth.stopAutoRefresh().catch(() => {
    console.warn('[SOFIA] No se pudo detener el ciclo nativo de renovación.');
  });
}

export function getIrisClient(): SupabaseClient | null {
  if (irisSupa) return irisSupa;
  if (!IRIS_URL || !IRIS_KEY) {
    console.warn('[IRIS-Main] No IRIS credentials found in env');
    return null;
  }
  const result = createMainSupabaseClient({
    url: IRIS_URL,
    key: IRIS_KEY,
    serviceName: 'IRIS-Main',
    fetch: createIrisProjectFetch(IRIS_URL, {
      scope: getOrganizationContext,
      publicKey: () => SOFIA_KEY,
      session: async () => {
        const { getSofiaSessionUserId } = await import('../main/sofia-session');
        const expected = getSofiaSessionUserId();
        if (!expected) return null;
        const sofia = getSofiaClient();
        const { data, error } = sofia ? await sofia.auth.getSession() : { data: { session: null }, error: null };
        if (error || !data.session || data.session.user.id !== expected || getSofiaSessionUserId() !== expected) return null;
        return { userId: expected, accessToken: data.session.access_token };
      },
    }),
  });
  if (!result.client) {
    console.error(`[IRIS-Main] ${result.error || 'No se pudo crear el cliente.'}`);
    return null;
  }
  irisSupa = result.client;
  return irisSupa;
}

export function getSofiaClient(): SupabaseClient | null {
  if (sofiaSupa) return sofiaSupa;
  if (!SOFIA_URL || !SOFIA_KEY) {
    console.warn('[SOFIA-Main] No SOFIA credentials found in env');
    return null;
  }
  const result = createMainSupabaseClient({
    url: SOFIA_URL,
    key: SOFIA_KEY,
    serviceName: 'SOFIA-Main',
    // Las consultas de organizaciones, reuniones y WhatsApp se ejecutan con la
    // identidad SOFIA publicada por el renderer. La persistencia sigue fuera
    // del SDK y cifrada en `main/sofia-session-store.ts`.
    withUserSession: !sofiaRendererOwnsRefresh,
    fetch: (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (sofiaRendererOwnsRefresh && url.pathname === '/auth/v1/token' &&
          url.searchParams.get('grant_type') === 'refresh_token') {
        // El SDK conserva la sesión ante un fallo transitorio. El Hub
        // publicará el siguiente par de tokens al completar la renovación.
        return Promise.resolve(new Response(null, { status: 503 }));
      }
      return fetchSofia(input, init);
    },
  });
  if (!result.client) {
    console.error(`[SOFIA-Main] ${result.error || 'No se pudo crear el cliente.'}`);
    return null;
  }
  sofiaSupa = result.client;
  return sofiaSupa;
}

export function isIrisAvailable(): boolean {
  return !!getIrisClient();
}

/** Retira la copia de main sin revocar la sesión compartida con el renderer. */
export async function discardSofiaClient(): Promise<void> {
  const client = sofiaSupa;
  sofiaSupa = null;
  await client?.auth.dispose();
}

/**
 * Credenciales de SOFIA para clientes efimeros (ej. verificacion de contraseña
 * via Supabase Auth sin contaminar la sesion del cliente memoizado).
 */
export function getSofiaCredentials(): { url: string; key: string } | null {
  if (!SOFIA_URL || !SOFIA_KEY) return null;
  return { url: SOFIA_URL, key: SOFIA_KEY };
}
