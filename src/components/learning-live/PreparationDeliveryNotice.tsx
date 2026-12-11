import type { PreparationDelivery } from '../../shared/preparation-delivery.contract';

export function PreparationDeliveryNotice({ delivery, refresh }: { delivery?: PreparationDelivery; refresh: () => void }) {
  if (!delivery) return null;
  const messages = {
    ready: 'Preparación automática disponible en esta sesión.',
    missing: 'No se encontró la preparación de esta sesión. Actualiza antes de continuar y solicita revisión si persiste. No programes otra reunión.',
    modified: 'La preparación del aula fue modificada. Se conserva el contenido actual; no se vuelve a importar automáticamente.',
    unavailable: 'No se pudo comprobar la preparación automática. Actualiza para reintentar.',
  };
  return <section aria-label="Carga automática de preparación" className="studio-preparation">
    <p role={['missing', 'unavailable'].includes(delivery.status) ? 'alert' : 'status'}>{messages[delivery.status]}</p>
    {delivery.source_revision && <p>Publicación {delivery.source_revision} · preparación {delivery.preparation_revision ?? '—'}</p>}
    {delivery.prepared_at ? <p>Carga confirmada: {new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23', timeZone: 'America/Mexico_City' }).format(new Date(delivery.prepared_at))} · CDMX</p>
      : delivery.status !== 'unavailable' && <p>Sin acuse temporal registrado; no se infiere una fecha histórica.</p>}
    {['missing', 'unavailable'].includes(delivery.status) && <button type="button" onClick={refresh}>Actualizar preparación</button>}
  </section>;
}
