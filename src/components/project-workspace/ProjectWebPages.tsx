import { useState } from 'react';
import { projectHubApi } from '../../services/project-hub-api';
import { safeWebUrl } from '../../services/project-web-url';
import { Button } from '../ui/Button';
import { ProjectGlyph } from './ProjectGlyph';
import { ProjectDialog } from './ProjectDialog';
import { ProjectEvidenceActions } from './ProjectEvidenceActions';
import { record, text, type DataRecord } from './dashboard-data';
import { useProjectCollection } from './useProjectCollection';
import { resourceRows } from './useProjectDashboard';
import { MoreButton } from './ManagementControls';

export function ProjectWebPages(props: { workspaceId: string; projectId: string; canWrite: boolean; canManage: boolean; onRefresh(): void; onOpenWeb?(url: string): void; onOpenBrowser?(): void }) {
  const [detail, setDetail] = useState<DataRecord | null>(null), [error, setError] = useState('');
  const list = useProjectCollection(`${props.workspaceId}/${props.projectId}/web`, cursor => projectHubApi.listEvidence(props.workspaceId, props.projectId, { cursor }), 'evidence_id');
  const rows = resourceRows(list.state.data, 'web');
  const refresh = () => { list.reload(); };
  const openDetail = async (row: DataRecord) => {
    setDetail(row); setError('');
    // Las colecciones anteriores pueden incluir varias páginas capturadas.
    if (row.evidence_type !== 'browser_collection') return;
    const result = await projectHubApi.getEvidence(props.workspaceId, props.projectId, text(row.evidence_id));
    if (result.success && result.data) setDetail(current => current?.evidence_id === row.evidence_id ? record(result.data) : current);
    else setError(result.error || 'No se pudo consultar la colección.');
  };
  const urlFor = (row: DataRecord) => safeWebUrl(text(record(row.metadata).url)) ?? safeWebUrl(text(row.external_reference));
  const capturedPages = Array.isArray(detail?.pm_project_evidence_items) ? detail.pm_project_evidence_items : [];
  const detailPages = capturedPages.length ? capturedPages : [detail?.metadata];
  return <section className="space-y-5" aria-label="Páginas del proyecto">
    <div className="project-resource-heading"><div><h2>Páginas web</h2><p>Las páginas que guardas desde el navegador de Soflia.</p></div><div className="project-resource-actions"><Button size="sm" variant="ghost" onClick={refresh}>Actualizar páginas</Button>{props.onOpenBrowser && <Button size="sm" onClick={props.onOpenBrowser}>Abrir navegador</Button>}</div></div>
    {list.state.loading && <p role="status" className="text-xs text-secondary">Cargando páginas…</p>}
    {list.state.error && <p role="alert" className="project-resource-notice">{list.state.error}<Button size="sm" onClick={list.reload}>Reintentar páginas</Button></p>}
    {!!rows.length && <div className="project-web-list">{rows.map(row => <article key={text(row.evidence_id)} className="project-web-row"><ProjectGlyph name="web" size={24} /><div><h3>{text(row.title, 'Página guardada')}</h3><p>{urlFor(row) || text(row.summary, 'Colección del navegador')}</p></div><Button size="sm" variant="ghost" onClick={() => void openDetail(row).catch(() => setError('No se pudo consultar la página.'))}>Ver detalle</Button><Button size="sm" variant="secondary" disabled={!props.onOpenWeb || !urlFor(row)} onClick={() => { const url = urlFor(row); if (url) props.onOpenWeb?.(url); }}>Abrir página</Button></article>)}</div>}
    {!rows.length && !list.state.loading && !list.state.error && <div className="project-resource-empty"><ProjectGlyph name="web" size={36} /><h3>Aún no hay páginas guardadas</h3><p>Abre el navegador de Soflia y usa Guardar en proyecto en la página que quieras conservar.</p></div>}
    {error && <p role="alert" className="project-resource-notice">{error}</p>}
    <MoreButton hasMore={list.hasMore} loading={list.moreLoading} onMore={() => void list.more()} />
    {detail && <ProjectDialog title={text(detail.title, 'Página guardada')} onClose={() => setDetail(null)}>
      {text(detail.summary) && <p className="mb-4 text-sm text-secondary">{text(detail.summary)}</p>}
      {detailPages.map((item, index) => {
        const row = record(item);
        const title = text(row.title);
        const content = text(row.content).slice(0, 20000);
        const savedUrl = !capturedPages.length && detail.evidence_type !== 'browser_collection' ? urlFor(detail) : null;
        const url = savedUrl ?? safeWebUrl(text(row.source_url)) ?? safeWebUrl(text(row.url));
        if (!title && !content && !url) return null;
        return <div key={index} className="mb-4">
          {title && <h3 className="text-sm font-semibold">{title}</h3>}
          {url && <>
            <p className="break-all text-xs text-secondary">{url}</p>
            <Button size="sm" variant="ghost" disabled={!props.onOpenWeb} onClick={() => { setDetail(null); props.onOpenWeb?.(url); }}>Abrir {title || 'página'}</Button>
          </>}
          {content && <p className="whitespace-pre-wrap text-xs text-secondary">{content}</p>}
        </div>;
      })}
      <ProjectEvidenceActions workspaceId={props.workspaceId} projectId={props.projectId} row={detail} canWrite={props.canWrite} canManage={props.canManage} onRefresh={() => { setDetail(null); refresh(); }} />
    </ProjectDialog>}
  </section>;
}
