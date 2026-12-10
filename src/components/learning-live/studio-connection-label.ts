import type { StudioSnapshot } from '../../shared/live-studio.contract';

export function studioConnectionLabel(connected: boolean, pending: boolean, status: StudioSnapshot['session_status']) {
  if(status==='ended')return 'Sesión finalizada';
  if(status==='cancelled')return 'Sesión cancelada';
  if(connected)return status==='live'?'Sesión en vivo':'Video conectado';
  return pending?'Conectando sesión…':'Conectar sesión';
}
