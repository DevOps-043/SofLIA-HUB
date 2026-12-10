import { useId } from 'react';
import { IconGlyph } from '../ui/IconGlyph';
import { SafeReleaseNotes } from '../update-notes/SafeReleaseNotes';

type ReleaseNotesToggleProps = {
  releaseNotes: string;
  showNotes: boolean;
  onToggle: () => void;
};

export function ReleaseNotesToggle({ releaseNotes, showNotes, onToggle }: ReleaseNotesToggleProps) {
  const notesId = useId();

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={showNotes}
        aria-controls={notesId}
        className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {showNotes ? 'Ocultar novedades' : 'Ver novedades'}
        <IconGlyph className={`size-3.5 motion-safe:transition-transform ${showNotes ? 'rotate-180' : ''}`}>
          <path d="m6 9 6 6 6-6" />
        </IconGlyph>
      </button>
      <div id={notesId} hidden={!showNotes} className="custom-scrollbar mt-2 max-h-32 overflow-y-auto rounded-lg border border-border bg-surface-2 p-3">
        {showNotes && <SafeReleaseNotes notes={releaseNotes} className="release-notes text-xs leading-relaxed text-secondary" />}
      </div>
    </div>
  );
}
