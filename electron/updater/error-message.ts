export function updaterErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;

  if (('code' in error && error.code === 'ERR_NETWORK_IO_SUSPENDED')
    || /\bERR_NETWORK_IO_SUSPENDED\b/.test(error.message)) {
    return 'La conexión de red se suspendió. Reintenta cuando vuelva la conexión.';
  }

  return error.message || fallback;
}
