import { useCallback, useEffect, useState } from 'react';
import type { DownloadProgress, UpdateAvailableInfo } from '../../services/updater-service';
import { installUpdate } from '../../services/updater-service';
import type { UpdateNotificationState, UpdatePhase } from './types';

export function useUpdateNotification() {
  const [state, setState] = useState<UpdateNotificationState>({
    phase: 'hidden',
    version: '',
    releaseNotes: null,
    progress: 0,
    error: null,
    dismissed: false,
    showNotes: false,
  });

  const patch = useCallback((next: Partial<UpdateNotificationState>) => {
    setState((current) => ({ ...current, ...next }));
  }, []);

  useEffect(() => {
    const bridge = window.updater;
    if (!bridge) return;
    const subscriptions = [
      bridge.onUpdateAvailable((info: UpdateAvailableInfo) => {
        patch({ version: info.version, releaseNotes: info.releaseNotes, phase: 'available', dismissed: false, error: null });
      }),
      bridge.onDownloadProgress((progress: DownloadProgress) => {
        patch({ phase: 'downloading', progress: progress.percent, error: null });
      }),
      bridge.onUpdateDownloaded(() => patch({ phase: 'ready', error: null })),
      bridge.onError((err) => patch({ error: err.message, phase: 'error' })),
    ];
    return () => { for (const unsubscribe of subscriptions) unsubscribe?.(); };
  }, [patch]);

  const setPhase = useCallback((phase: UpdatePhase) => patch({ phase }), [patch]);
  const handleDownload = useCallback(async () => {
    const fallback = 'No se pudo descargar la actualización.';
    try {
      patch({ phase: 'downloading', progress: 0, error: null });
      const result = await window.updater.downloadUpdate();
      if (!result.success) patch({ phase: 'error', error: result.error || fallback });
    } catch (error) {
      patch({ error: error instanceof Error ? error.message : fallback, phase: 'error' });
    }
  }, [patch]);
  const retry = useCallback(async () => {
    const fallback = 'No se pudieron buscar actualizaciones.';
    patch({ error: null, phase: 'hidden' });
    try {
      const result = await window.updater.checkForUpdates();
      if (!result.success) patch({ phase: 'error', error: result.error || fallback });
    } catch (error) {
      patch({ phase: 'error', error: error instanceof Error ? error.message : fallback });
    }
  }, [patch]);

  return {
    state,
    setPhase,
    handleDownload,
    handleInstall: async () => {
      patch({ error: null });
      try { await installUpdate(); }
      catch (error) { patch({ error: error instanceof Error ? error.message : 'No se pudo instalar la actualización.', phase: 'error' }); }
    },
    handleDismiss: () => patch({ dismissed: true }),
    toggleNotes: () => patch({ showNotes: !state.showNotes }),
    retry,
  };
}
