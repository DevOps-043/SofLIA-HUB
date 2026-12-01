/** Sin opción, conservar espera de documento para agentes y clientes previos. */
export interface BrowserNavigationOptions {
  /** Acceso académico privado: URL oculta y sin historial/restauración. */
  sensitive?: boolean;
  waitForLoad?: boolean;
}

export interface BrowserObservationOptions {
  domOnly?: boolean;
  /** Revela un enlace en el documento principal. Requiere permiso de interacción. */
  findLink?: string;
}

export function normalizeBrowserOptionLabel(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 160 || /[\p{Cc}]/u.test(value)) return undefined;
  return value.trim().replace(/\s+/g, ' ') || undefined;
}

export function normalizeBrowserLinkQuery(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 160) return undefined;
  const query = value.replace(/[\p{Cc}\s]+/gu, ' ').trim();
  return query.length >= 3 ? query : undefined;
}

const NETWORK_FAILURE_TITLES: Readonly<Record<string, string>> = {
  ERR_NAME_NOT_RESOLVED: 'No se encontró el sitio',
  ERR_NAME_RESOLUTION_FAILED: 'No se encontró el sitio',
  ERR_INTERNET_DISCONNECTED: 'No hay conexión a Internet',
  ERR_CONNECTION_REFUSED: 'El sitio rechazó la conexión',
  ERR_CONNECTION_TIMED_OUT: 'El sitio tardó demasiado en responder',
  ERR_TIMED_OUT: 'El sitio tardó demasiado en responder',
  ERR_CONNECTION_CLOSED: 'La conexión se cerró',
  ERR_CONNECTION_RESET: 'La conexión se interrumpió',
  ERR_ADDRESS_UNREACHABLE: 'No se pudo conectar con el sitio',
};

export function identifyBrowserNetworkFailure(error: string | null): { code: string; title: string } | null {
  const code = /^(?:net::)?(ERR_[A-Z_]+)(?=\s|$)/.exec(error ?? '')?.[1];
  if (!code) return null;
  const title = NETWORK_FAILURE_TITLES[code];
  return title ? { code, title } : null;
}

/** Geometría de la vista. La interfaz puede componer el inicio y los errores de red de la vista única. */
export interface BrowserViewport {
  x: number;
  y: number;
  width: number;
  height: number;
  homeInShell?: boolean;
}
