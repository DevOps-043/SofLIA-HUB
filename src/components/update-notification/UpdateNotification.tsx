import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { IconGlyph } from '../ui/IconGlyph';
import { NotificationActions } from './NotificationActions';
import { ProgressBar } from './ProgressBar';
import { ReleaseNotesToggle } from './ReleaseNotesToggle';
import { StatusIcon } from './StatusIcon';
import type { UpdatePhase } from './types';
import { useUpdateNotification } from './useUpdateNotification';

const TITLES: Record<Exclude<UpdatePhase, 'hidden'>, string> = {
  available: 'Actualización disponible',
  downloading: 'Descargando actualización',
  ready: 'Lista para instalar',
  error: 'Error de actualización',
};

export function UpdateNotification() {
  const { state, handleDownload, handleDismiss, handleInstall, retry, toggleNotes } = useUpdateNotification();
  const { phase, dismissed, error, version, progress, releaseNotes, showNotes } = state;
  if (phase === 'hidden' || dismissed) return null;

  const description = phase === 'error' ? error : version && `Soflia Hub v${version}`;

  return (
    <aside aria-label="Actualizaciones de Soflia Hub" className="fixed inset-x-3 bottom-3 z-[9999] ml-auto max-w-[21rem] motion-safe:animate-slide-up sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[21rem]">
      <Card padded={false} className="space-y-3 p-4 shadow-xl shadow-accent/10 dark:shadow-xl dark:shadow-black/25">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
          <StatusIcon phase={phase} />
          <div role="status" className="min-w-0 self-center">
            <p className="text-sm leading-snug font-semibold text-(--color-text-main)">{TITLES[phase]}</p>
            {description && <p className="mt-1 text-xs leading-relaxed wrap-anywhere text-secondary">{description}</p>}
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label="Cerrar notificación de actualización"
            onClick={handleDismiss}
            className="size-8 p-0! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:active:scale-100 motion-reduce:transition-none"
          >
            <IconGlyph className="size-4"><path d="m6 6 12 12M18 6 6 18" /></IconGlyph>
          </Button>
        </div>
        {phase === 'downloading' && <ProgressBar progress={progress} />}
        {phase === 'available' && releaseNotes && (
          <ReleaseNotesToggle releaseNotes={releaseNotes} showNotes={showNotes} onToggle={toggleNotes} />
        )}
        <NotificationActions
          phase={phase}
          onDownload={handleDownload}
          onDismiss={handleDismiss}
          onInstall={handleInstall}
          onRetry={retry}
        />
      </Card>
    </aside>
  );
}
