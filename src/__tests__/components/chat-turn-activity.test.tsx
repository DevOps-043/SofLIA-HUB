import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { TurnActivity } from '../../adapters/desktop_ui/chat-ui/messages/TurnActivity';
import { normalizeMessage } from '../../services/chat/normalize';
import { normalizeTurnActivity } from '../../shared/chat-turn-activity';

it('conserva la actividad desplegable del mensaje y descarta campos privados', () => {
  const activity = [
    { id: 'evaluar', kind: 'phase', name: 'evaluate', status: 'completed' },
    { id: 'consulta', kind: 'tool', name: 'driver_inventory', status: 'failed', args: { command: 'DATOS-PRIVADOS' } },
    { id: 'navegar', kind: 'tool', name: 'navigate_integrated_browser', status: 'failed', detail: 'navigation', error: 'DATOS-PRIVADOS' },
  ] as const;
  const message = normalizeMessage({ id: 'turno', role: 'model', text: 'No pude leer el inventario.',
    activity: [...activity] });
  expect(JSON.stringify(message)).not.toContain('DATOS-PRIVADOS');
  const { container } = render(<TurnActivity entries={message?.activity} />);
  const summary = screen.getByText('Actividad del turno');
  fireEvent.click(summary);
  expect(container.querySelector('details')).toHaveAttribute('open');
  expect(screen.getByText('Consultando controladores instalados')).toBeInTheDocument();
  expect(screen.getAllByText('Falló')).toHaveLength(2);
  expect(screen.getByText('El navegador no confirmó la carga del destino.')).toBeInTheDocument();
  expect(screen.queryByText('DATOS-PRIVADOS')).not.toBeInTheDocument();
  const reading = { id: 'leer', kind: 'tool', name: 'read_browser_dom', status: 'pending' };
  expect(normalizeTurnActivity([{ ...reading, detail: 'DATOS-PRIVADOS' }])).toEqual([reading]);
});
