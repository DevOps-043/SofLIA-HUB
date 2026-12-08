import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UpdateNotification } from '../../components/UpdateNotification';
import { useUpdatePanel } from '../../components/update-panel/useUpdatePanel';
import { useUpdaterPanel } from '../../components/update-panel/useUpdaterPanel';
import { useUpdateNotification } from '../../components/update-notification/useUpdateNotification';

function installBridge() {
  Object.defineProperty(window, 'updater', { configurable: true, value: {
    getStatus: vi.fn(async () => ({ state: 'downloaded', currentVersion: '1.0.0' })),
    installUpdate: vi.fn(async () => ({ success: false, error: 'Salida cancelada' })),
    onUpdateAvailable: vi.fn(), onDownloadProgress: vi.fn(), onUpdateDownloaded: vi.fn(), onError: vi.fn(), removeListeners: vi.fn(),
  } });
}

afterEach(() => { Reflect.deleteProperty(window, 'updater'); });

describe('presentación de la notificación de actualización', () => {
  it('muestra una sola barra accesible y la retira cuando la descarga termina', async () => {
    installBridge();
    const available = vi.fn<Window['updater']['onUpdateAvailable']>();
    const progress = vi.fn<Window['updater']['onDownloadProgress']>();
    const downloaded = vi.fn<Window['updater']['onUpdateDownloaded']>();
    window.updater.onUpdateAvailable = available;
    window.updater.onDownloadProgress = progress;
    window.updater.onUpdateDownloaded = downloaded;
    window.updater.downloadUpdate = vi.fn(async () => ({ success: true }));

    render(<UpdateNotification />);
    const info = { version: '1.0.0', releaseDate: '', releaseNotes: 'Mejoras de estabilidad' };
    act(() => available.mock.calls[0][0](info));
    const notes = screen.getByRole('button', { name: 'Ver novedades' });
    expect(notes).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(notes);
    expect(notes).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(info.releaseNotes)).toBeVisible();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Actualizar ahora' })));
    expect(window.updater.downloadUpdate).toHaveBeenCalledOnce();
    act(() => progress.mock.calls[0][0]({ percent: 63, bytesPerSecond: 1, transferred: 63, total: 100 }));
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(screen.getByRole('progressbar', { name: 'Progreso de descarga' })).toHaveAttribute('aria-valuenow', '63');
    expect(await screen.findByText('63%')).toBeVisible();
    expect(screen.getByText('Soflia Hub v1.0.0')).toBeVisible();

    act(() => downloaded.mock.calls[0][0](info));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reiniciar para actualizar' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar notificación de actualización' }));
    expect(screen.queryByRole('complementary', { name: 'Actualizaciones de Soflia Hub' })).not.toBeInTheDocument();
  });
});

describe('errores visibles de instalación', () => {
  it('libera la búsqueda y muestra el fallo aunque no llegue un evento de main', async () => {
    installBridge();
    window.updater.checkForUpdates = vi.fn(async () => ({ success: false, error: 'Red no disponible' }));
    const { result, unmount } = renderHook(() => useUpdatePanel());
    await act(async () => { await result.current.handleCheck(); });
    expect(result.current.checking).toBe(false);
    expect(result.current.error).toBe('Red no disponible');
    unmount();
  });

  it.each(['available', 'not-available', 'idle', 'error'] as const)('finaliza la búsqueda con estado %s sin depender de eventos', async (state) => {
    installBridge();
    window.updater.checkForUpdates = vi.fn(async () => ({ success: true }));
    window.updater.getStatus = vi.fn(async () => ({ state, currentVersion: '0.9.9', availableVersion: null, releaseNotes: null, downloadProgress: null, error: state === 'error' ? 'Servicio no disponible' : null }));
    const { result, unmount } = renderHook(() => useUpdatePanel());
    await act(async () => { await result.current.handleCheck(); });
    expect(result.current.checking).toBe(false);
    expect(result.current.state).toBe(state);
    if (state === 'error') expect(result.current.error).toBe('Servicio no disponible');
    unmount();
  });

  it.each([useUpdatePanel, useUpdaterPanel])('el panel conserva el error de main', async (usePanel) => {
    installBridge();
    const { result, unmount } = renderHook(() => usePanel());
    await act(async () => { await result.current.handleInstall(); });
    expect(result.current.error).toBe('Salida cancelada');
    unmount();
  });

  it('la notificación no ignora una instalación cancelada', async () => {
    installBridge();
    const { result, unmount } = renderHook(() => useUpdateNotification());
    await act(async () => { await result.current.handleInstall(); });
    expect(result.current.state).toMatchObject({ phase: 'error', error: 'Salida cancelada' });
    unmount();
  });

  it('la notificación muestra los rechazos de descarga y reintento sin eventos', async () => {
    installBridge();
    window.updater.downloadUpdate = vi.fn(async () => ({ success: false, error: 'Descarga interrumpida' }));
    window.updater.checkForUpdates = vi.fn(async () => ({ success: false, error: 'Red no disponible' }));
    const { result } = renderHook(() => useUpdateNotification());
    await act(async () => { await result.current.handleDownload(); });
    expect(result.current.state).toMatchObject({ phase: 'error', error: 'Descarga interrumpida' });
    await act(async () => { await result.current.retry(); });
    expect(result.current.state).toMatchObject({ phase: 'error', error: 'Red no disponible' });
  });

  it('libera sólo las suscripciones propias de la notificación', () => {
    installBridge();
    const disposers = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    window.updater.onUpdateAvailable = vi.fn(() => disposers[0]);
    window.updater.onDownloadProgress = vi.fn(() => disposers[1]);
    window.updater.onUpdateDownloaded = vi.fn(() => disposers[2]);
    window.updater.onError = vi.fn(() => disposers[3]);
    const { unmount } = renderHook(() => useUpdateNotification());
    unmount();
    for (const dispose of disposers) expect(dispose).toHaveBeenCalledOnce();
    expect(window.updater.removeListeners).not.toHaveBeenCalled();
  });
});
