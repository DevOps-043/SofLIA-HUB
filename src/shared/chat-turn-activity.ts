export const TURN_PHASES = {
  evaluate: 'Evaluar el siguiente paso',
  recover: 'Revisar el bloqueo y continuar',
  close: 'Preparar el resultado con lo verificado',
} as const;

export type ChatTurnActivity = {
  id: string;
  status: 'running' | 'completed' | 'failed' | 'interrupted' | 'pending';
} & ({ kind: 'tool'; name: string } | { kind: 'phase'; name: keyof typeof TURN_PHASES });

export const MAX_TURN_ACTIVITY = 128;

export function normalizeTurnActivity(value: unknown): ChatTurnActivity[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const entries = new Map<string, ChatTurnActivity>();
  for (const row of value.slice(-MAX_TURN_ACTIVITY)) {
    if (!row || typeof row !== 'object') continue;
    const { id, kind, name, status } = row as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[\w-]{1,96}$/.test(id) || typeof name !== 'string'
      || !/^[a-zA-Z][a-zA-Z\d_-]{0,79}$/.test(name)) continue;
    if (status !== 'running' && status !== 'completed' && status !== 'failed'
      && status !== 'interrupted' && status !== 'pending') continue;
    if (kind === 'tool') entries.set(id, { id, kind, name, status });
    else if (kind === 'phase' && Object.prototype.hasOwnProperty.call(TURN_PHASES, name)) {
      entries.set(id, { id, kind, name: name as keyof typeof TURN_PHASES, status });
    }
  }
  return entries.size ? [...entries.values()] : undefined;
}
