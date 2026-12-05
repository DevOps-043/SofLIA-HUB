export const TURN_PHASES = {
  evaluate: 'Evaluar el siguiente paso',
  recover: 'Revisar el bloqueo y continuar',
  close: 'Preparar el resultado con lo verificado',
} as const;

const BROWSER_INTERACTION_DETAILS = {
  'control-covered': 'Otro elemento de la página cubría el control.',
  'control-disabled': 'El control estaba deshabilitado.',
  'control-not-visible': 'El control quedó fuera de la vista o dejó de estar visible.',
  'control-isolated-frame': 'El control estaba en un marco de otro origen.',
  'option-unavailable': 'La opción exacta ya no estaba disponible para seleccionarla.',
  'option-required': 'El selector requería una opción exacta.',
  'control-reference-expired': 'La página cambió y la referencia al control perdió vigencia.',
} as const;

export type BrowserInteractionDetail = keyof typeof BROWSER_INTERACTION_DETAILS;

export function readBrowserInteractionDetail(value: unknown): BrowserInteractionDetail | undefined {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(BROWSER_INTERACTION_DETAILS, value)
    ? value as BrowserInteractionDetail : undefined;
}

export const TURN_ACTIVITY_DETAILS = {
  navigation: 'El navegador no confirmó la carga del destino.',
  dom: 'Faltó una lectura verificable de la página.',
  target: 'El elemento ya no se pudo identificar en la página.',
  interaction: 'El navegador no pudo realizar la acción en el elemento.',
  confirmation: 'La acción quedó sin autorización.',
  'download-observation': 'El navegador no confirmó la descarga.',
  loading: 'La página seguía cargando.',
  ...BROWSER_INTERACTION_DETAILS,
} as const;

export type ChatTurnActivity = {
  id: string;
  status: 'running' | 'completed' | 'failed' | 'interrupted' | 'pending';
} & ({ kind: 'tool'; name: string; detail?: keyof typeof TURN_ACTIVITY_DETAILS } | { kind: 'phase'; name: keyof typeof TURN_PHASES });

export const MAX_TURN_ACTIVITY = 128;

export function readTurnActivityDetail(value: unknown): keyof typeof TURN_ACTIVITY_DETAILS | undefined {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(TURN_ACTIVITY_DETAILS, value)
    ? value as keyof typeof TURN_ACTIVITY_DETAILS : undefined;
}

export function normalizeTurnActivity(value: unknown): ChatTurnActivity[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const entries = new Map<string, ChatTurnActivity>();
  for (const row of value.slice(-MAX_TURN_ACTIVITY)) {
    if (!row || typeof row !== 'object') continue;
    const { id, kind, name, status, detail } = row as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[\w-]{1,96}$/.test(id) || typeof name !== 'string'
      || !/^[a-zA-Z][a-zA-Z\d_-]{0,79}$/.test(name)) continue;
    if (status !== 'running' && status !== 'completed' && status !== 'failed'
      && status !== 'interrupted' && status !== 'pending') continue;
    if (kind === 'tool') {
      const safeDetail = status === 'failed' || status === 'pending' ? readTurnActivityDetail(detail) : undefined;
      entries.set(id, { id, kind, name, status, ...(safeDetail ? { detail: safeDetail } : {}) });
    }
    else if (kind === 'phase' && Object.prototype.hasOwnProperty.call(TURN_PHASES, name)) {
      entries.set(id, { id, kind, name: name as keyof typeof TURN_PHASES, status });
    }
  }
  return entries.size ? [...entries.values()] : undefined;
}
