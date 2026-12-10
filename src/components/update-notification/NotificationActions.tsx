import { Button } from '../ui/Button';
import type { UpdatePhase } from './types';

const actionClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:active:scale-100 motion-reduce:transition-none';

export function NotificationActions({
  phase,
  onDownload,
  onDismiss,
  onInstall,
  onRetry,
}: {
  phase: UpdatePhase;
  onDownload: () => void;
  onDismiss: () => void;
  onInstall: () => void;
  onRetry: () => void;
}) {
  if (phase === 'available') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={onDownload} className={`grow ${actionClass}`}>
          Actualizar ahora
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onDismiss} className={actionClass}>
          Más tarde
        </Button>
      </div>
    );
  }
  if (phase === 'ready') {
    return (
      <Button type="button" size="sm" onClick={onInstall} className={`w-full ${actionClass}`}>
        Reiniciar para actualizar
      </Button>
    );
  }
  if (phase === 'error') {
    return (
      <Button type="button" size="sm" variant="secondary" onClick={onRetry} className={`w-full ${actionClass}`}>
        Reintentar
      </Button>
    );
  }
  return null;
}
