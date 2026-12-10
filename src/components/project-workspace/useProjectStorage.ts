import { useCallback, useEffect, useRef, useState } from 'react';
import { projectHubApi } from '../../services/project-hub-api';
import type { ProjectLocationFiles } from '../../shared/project-creation';

export function useProjectStorage(workspaceId: string, projectId: string) {
  const [data, setData] = useState<ProjectLocationFiles | null>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState(''), [linking, setLinking] = useState(false);
  const generation = useRef(0), active = useRef<string | null>(null), live = useRef(true), linkPending = useRef(false);
  const load = useCallback(async () => {
    const request = ++generation.current; setLoading(true); setLoadError('');
    try {
      const result = await projectHubApi.locationFiles({ workspaceId, projectId });
      if (!live.current || request !== generation.current) return;
      if (result.success && result.data) setData(result.data);
      else {
        setData(null);
        setLoadError(result.error || 'No se pudo consultar la carpeta del proyecto.');
      }
    } catch {
      if (live.current && request === generation.current) {
        setData(null);
        setLoadError('No se pudo consultar la carpeta del proyecto.');
      }
    }
    finally { if (live.current && request === generation.current) setLoading(false); }
  }, [workspaceId, projectId]);
  useEffect(() => { const sequence = generation; live.current = true; const timer = window.setTimeout(() => void load(), 0); return () => { window.clearTimeout(timer); live.current = false; sequence.current++; const id = active.current; active.current = null; if (id) void projectHubApi.cancelLocationUpload(id).catch(() => {}); }; }, [load]);
  const upload = async () => {
    if (active.current) return; const id = crypto.randomUUID(); active.current = id; setBusy(true); setMessage('Selecciona los archivos para este proyecto.');
    try {
      const result = await projectHubApi.uploadLocationFiles({ workspaceId, projectId, operationId: id });
      if (!live.current || active.current !== id) return;
      setMessage(result.success ? `${result.data?.uploaded ?? 0} archivo(s) añadido(s).` : `${result.error || (result.cancelled ? 'Selección cancelada.' : 'No se pudo completar la selección.')}${result.uncertain || result.recoveryRequired ? ' Revisa el destino antes de repetir.' : ''}`);
      await load();
    } catch { if (live.current && active.current === id) setMessage('No se confirmó la operación. Revisa el destino antes de repetir.'); }
    finally { if (live.current && active.current === id) { active.current = null; setBusy(false); } }
  };
  const recover = async () => {
    if (active.current || linkPending.current) return;
    linkPending.current = true;
    setLinking(true);
    setMessage('');
    try {
      const result = await projectHubApi.recoverLocalFolder({ workspaceId, projectId });
      if (!live.current) return;
      if (result.success) {
        setMessage('Carpeta vinculada a este proyecto.');
        await load();
      } else if (!result.cancelled) setMessage(result.error || 'No se pudo vincular la carpeta.');
    } catch {
      if (live.current) setMessage('No se pudo confirmar la ubicación. Actualiza los archivos y revisa el destino.');
    } finally {
      linkPending.current = false;
      if (live.current) setLinking(false);
    }
  };
  return { data, loading, loadError, busy, linking, message, load, upload, recover, cancel: () => active.current ? projectHubApi.cancelLocationUpload(active.current) : Promise.resolve() };
}
