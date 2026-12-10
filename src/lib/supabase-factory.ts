/**
 * Supabase Factory — Renderer Process
 * Utilidades compartidas para crear clientes Supabase en Electron.
 * Elimina la duplicación de localStorageAdapter, isValidUrl y electronFetch.
 */
import { createClient, navigatorLock, SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseFetch } from '../shared/supabase-http';
import { isOrbWindowRenderer } from '../services/auth-state';

/** Adapter de almacenamiento usando localStorage (Electron desktop) */
export const localStorageAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    return localStorage.getItem(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    localStorage.setItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    localStorage.removeItem(key);
  },
};

/** Valida que un string sea una URL válida */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Fetch resiliente para Electron renderer.
 * Mantiene el workaround de ignorar AbortSignal entrante, pero agrega timeout
 * propio y retries solo para lecturas idempotentes.
 */
export const electronFetch: typeof globalThis.fetch = createSupabaseFetch({
  serviceName: 'renderer-supabase',
  stripIncomingSignal: true,
});

/**
 * Crea un cliente Supabase con la configuración estándar de Electron.
 * @param url URL de la instancia Supabase
 * @param anonKey Clave anónima
 * @param storageKey Clave de localStorage para persistir sesión (opcional)
 */
export function createElectronSupabaseClient(
  url: string,
  anonKey: string,
  storageKey?: string,
): SupabaseClient | null {
  if (!url || !anonKey || !isValidUrl(url)) {
    return null;
  }

  const orb = isOrbWindowRenderer();
  const client = createClient(url, anonKey, {
    auth: {
      storage: localStorageAdapter,
      ...(storageKey ? { storageKey } : {}),
      autoRefreshToken: !orb,
      ...(globalThis.navigator?.locks ? { lock: navigatorLock } : {}),
      persistSession: true,
      detectSessionInUrl: false,
    },
    global: {
      fetch: electronFetch,
    },
  });
  if (storageKey === 'sofia-auth-token' && !orb && typeof window !== 'undefined' && 'authState' in window) {
    // Electron mantiene servicios de canal activos con el Hub oculto en bandeja.
    // startAutoRefresh reemplaza la pausa automática por visibilidad del SDK.
    void client.auth.startAutoRefresh().catch(() => {
      console.warn('[SOFIA] No se pudo iniciar la renovación en segundo plano.');
    });
  }
  return client;
}
