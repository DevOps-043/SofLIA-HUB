import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SessionAgendaCard } from '../../components/learning-live/SessionAgendaCard';
import type { LiveCatalogSession } from '../../shared/learning-live-catalog';

afterEach(cleanup);
it('refleja instructor y horario actualizados y conserva el acceso a la misma aula', () => {
  const initial: LiveCatalogSession = { id: '51000000-0000-4000-8000-000000000009', title: 'Actividad de aula sintética', description: '', starts_at: '2026-12-08T14:20:00Z', duration_minutes: 90, status: 'scheduled', session_type: 'meeting', course_title: 'IA en educación', instructor_name: 'Anterior QA' };
  const open = vi.fn();
  const view = render(<SessionAgendaCard session={initial} history managing featured onSelect={() => open(initial.id)} />);
  expect(screen.getByText('Sin cierre registrado')).toBeInTheDocument();
  const updated = { ...initial, starts_at: '2099-12-10T14:43:00.000Z', instructor_name: 'Alex sintético' };
  view.rerender(<SessionAgendaCard session={updated} managing featured onSelect={() => open(updated.id)} />);
  expect(screen.queryByText('Anterior QA')).not.toBeInTheDocument();
  expect(screen.getByText('Alex sintético')).toBeInTheDocument();
  expect(screen.queryByText('Sin cierre registrado')).not.toBeInTheDocument();
  const times = view.container.querySelectorAll('time');
  expect(times).toHaveLength(2);
  for (const time of times) expect(time.getAttribute('datetime')).toBe(updated.starts_at);
  const visibleTime = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' }).format(new Date(updated.starts_at));
  expect(times[1].textContent).toContain(visibleTime);
  expect(screen.getByText('90 min')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Preparar aula' }));
  expect(open).toHaveBeenCalledExactlyOnceWith(initial.id);
});
