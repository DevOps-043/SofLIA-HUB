import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { TurnActivity } from '../../adapters/desktop_ui/chat-ui/messages/TurnActivity';
import { normalizeMessage } from '../../services/chat/normalize';

it('conserva la actividad desplegable del mensaje y descarta campos privados', () => {
  const activity = [
    { id: 'evaluar', kind: 'phase', name: 'evaluate', status: 'completed' },
    { id: 'consulta', kind: 'tool', name: 'driver_inventory', status: 'failed', args: { command: 'DATOS-PRIVADOS' } },
  ] as const;
  const message = normalizeMessage({ id: 'turno', role: 'model', text: 'No pude leer el inventario.',
    activity: [...activity] });
  expect(JSON.stringify(message)).not.toContain('DATOS-PRIVADOS');
  const { container } = render(<TurnActivity entries={message?.activity} />);
  const summary = screen.getByText('Actividad del turno');
  fireEvent.click(summary);
  expect(container.querySelector('details')).toHaveAttribute('open');
  expect(screen.getByText('Consultando controladores instalados')).toBeInTheDocument();
  expect(screen.getByText('Falló')).toBeInTheDocument();
});
