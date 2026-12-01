import { TURN_ACTIVITY_DETAILS, TURN_PHASES, type ChatTurnActivity } from '../../../../shared/chat-turn-activity';
import { getToolDisplayName } from '../tool-display-names';

const STATUS = { running: 'En curso', completed: 'Hecho', failed: 'Falló', interrupted: 'Interrumpido', pending: 'Por verificar' } as const;

export function TurnActivity({ entries, active }: { entries?: ChatTurnActivity[]; active?: boolean }) {
  if (!entries?.length) return null;
  const latest = entries[entries.length - 1];
  return (
    <details className="mb-2 w-full min-w-0 text-xs text-gray-600 dark:text-gray-300">
      <summary className="w-fit cursor-pointer rounded-md px-1 py-1 font-medium hover:text-accent focus-visible:outline focus-visible:outline-accent">
        {active ? label(latest) : 'Actividad del turno'} <span className="font-normal tabular-nums">· {entries.length}</span>
      </summary>
      <ol className="ml-2 mt-1 max-h-52 space-y-1 overflow-y-auto border-l border-border pl-3 pr-2">
        {entries.map(entry => (
          <li key={entry.id} className="flex min-w-0 justify-between gap-3 py-1">
            <span className="min-w-0 break-words">
              {label(entry)}
              {entry.kind === 'tool' && entry.detail && (
                <span className="mt-0.5 block text-gray-500 dark:text-gray-400">{TURN_ACTIVITY_DETAILS[entry.detail]}</span>
              )}
            </span>
            <span className="shrink-0 text-gray-500 dark:text-gray-400">{STATUS[entry.status]}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function label(entry: ChatTurnActivity): string {
  return entry.kind === 'phase' ? TURN_PHASES[entry.name] : getToolDisplayName(entry.name).replace(/(?:\.{3}|…)$/u, '');
}
