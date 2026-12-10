import { IconGlyph } from '../ui/IconGlyph';
import { CheckIcon } from '../ui/Icons';
import type { UpdatePhase } from './types';

export function StatusIcon({ phase }: { phase: UpdatePhase }) {
  const iconClass = phase === 'ready'
    ? 'border-success/20 bg-success/10 text-success'
    : phase === 'error'
      ? 'border-danger/20 bg-danger/10 text-danger'
      : 'border-accent/15 bg-accent/10 text-accent';

  return (
    <div className={`grid size-9 place-items-center rounded-xl border ${iconClass}`}>
      {phase === 'ready' ? (
        <CheckIcon size={18} />
      ) : phase === 'error' ? (
        <IconGlyph className="size-[18px]">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8.5v4m0 3h.01" />
        </IconGlyph>
      ) : (
        <IconGlyph className="size-[18px]">
          <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M12 4v11m-4-4 4 4 4-4" />
        </IconGlyph>
      )}
    </div>
  );
}
