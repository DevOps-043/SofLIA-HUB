import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MasterAccessCard } from '../../components/whatsapp-setup/MasterAccessCard';

describe('Guardar permisos de WhatsApp', () => {
  it('agrupa los cambios y conserva el borrador si el guardado no cambia el estado', async () => {
    const number = '5215555555555';
    const save = vi.fn(async () => {});
    const props = {
      allowedNumbers: [number],
      contactPermissions: {},
      masterNumber: '',
      masterNumberInput: '',
      masterPermissions: [],
      onMasterNumberInputChange: vi.fn(),
      onSaveMasterNumber: vi.fn(),
      onSavePermissions: save,
    };
    const { rerender } = render(<MasterAccessCard {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver archivos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver pantalla' }));
    expect(save).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar permisos' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar permisos' })).toBeEnabled());
    expect(save).toHaveBeenCalledExactlyOnceWith(number, ['files_read', 'screen_view']);
    expect(screen.getByRole('button', { name: 'Ver pantalla' })).toHaveAttribute('aria-pressed', 'true');

    rerender(<MasterAccessCard {...props} contactPermissions={{ [number]: ['files_read', 'screen_view'] }} />);
    expect(screen.queryByRole('button', { name: 'Guardar permisos' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver pantalla' })).toHaveAttribute('aria-pressed', 'true');
  });
});
