import type { StudioSnapshot } from './live-studio.contract';

/** El ciclo académico no retrocede; una respuesta tardía puede compartir revisión del contenido. */
export function keepConfirmedSessionStatus(previous: StudioSnapshot | null, next: StudioSnapshot): StudioSnapshot {
  if (!previous || previous.session_id !== next.session_id || previous.user_id !== next.user_id) return next;
  const status = previous.session_status;
  const terminal = status === 'ended' || status === 'cancelled';
  if (terminal || status === 'live' && next.session_status === 'scheduled') return { ...next, session_status: status };
  return next;
}
