import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnifiedProjectHub } from '../../components/project-hub/UnifiedProjectHub';
import { projectHubApi } from '../../services/project-hub-api';
import type { ProjectDownloadResult } from '../../shared/project-hub-files';

vi.mock('../../services/project-hub-api', () => ({ projectHubApi: {
  getLocation: vi.fn(),
  updateProject: vi.fn(),
  getTaskOptions: vi.fn(),
  createProjectCycle: vi.fn(),
  locationFiles: vi.fn(),
  cloudAccounts: vi.fn(async () => ({ success: true, data: [] })),
  listDocuments: vi.fn(async()=>({success:true,data:[]})), getProject: vi.fn(), analytics: vi.fn(), listEvidence: vi.fn(), downloadFile: vi.fn(), cancelDownload: vi.fn(), cancelUpload: vi.fn(),
} }));
vi.mock('../../services/integrated-browser-service', () => ({ integratedBrowserService: {} }));
const ID = '12345678-1234-4123-8123-123456789012';
const EVIDENCE = '22345678-1234-4123-8123-123456789012';
let resolve!: (result: ProjectDownloadResult) => void;
beforeEach(() => {
  vi.mocked(projectHubApi.getLocation).mockResolvedValue({ success: true, data: null });
  vi.mocked(projectHubApi.locationFiles).mockResolvedValue({ success: true, data: { location: null, files: [], partial: false } });
  vi.mocked(projectHubApi.getProject).mockResolvedValue({ success: true, data: { project_id: ID, workspace_id: ID, project_name: 'Proyecto inicial', project_key: 'PR', project_status: 'active', completion_percentage: 0 } } as Awaited<ReturnType<typeof projectHubApi.getProject>>);
  vi.mocked(projectHubApi.analytics).mockResolvedValue({ success: true, data: {} });
  vi.mocked(projectHubApi.listEvidence).mockResolvedValue({ success: true, data: [
    { evidence_id: EVIDENCE, evidence_type: 'upload', title: 'Archivo listo', created_at: '2026-10-22', metadata: { upload_state: 'ready' } },
    { evidence_id: 'pendiente', evidence_type: 'upload', title: 'Archivo pendiente', created_at: '2026-10-22', metadata: { upload_state: 'pending' } },
    { evidence_id: 'enlace', evidence_type: 'link', title: 'Enlace', created_at: '2026-10-22' },
  ] });
  vi.mocked(projectHubApi.downloadFile).mockImplementation(() => new Promise<ProjectDownloadResult>(accept => { resolve = accept; }));
  vi.mocked(projectHubApi.cancelDownload).mockResolvedValue({ success: true });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });
async function openSources() {
  await screen.findByRole('heading', { name: 'Proyecto inicial' }); fireEvent.click(screen.getByRole('button', { name: 'Archivos' }));
  return screen.findByRole('button', { name: 'Guardar copia' });
}
describe('Fuentes Project Hub integradas', () => {
  it('crea un ciclo con fechas válidas y vuelve a listar el estado actual de IRIS', async () => {
    const project = { project_id: ID, workspace_id: ID, project_name: 'Proyecto con equipo', project_key: 'PR',
      project_status: 'active', completion_percentage: 0, role: 'admin', health_status: 'none', priority_level: 'medium', team_id: EVIDENCE, updated_at: '2026-12-09T12:00:00Z' };
    vi.mocked(projectHubApi.getProject).mockResolvedValue({ success: true, data: project });
    const cycle = { name: 'Ciclo de QA', start_date: '2026-12-09', end_date: '2026-12-16' };
    vi.mocked(projectHubApi.getTaskOptions)
      .mockResolvedValueOnce({ success: true, data: { can_manage_statuses: true, cycles: [] } })
      .mockResolvedValue({ success: true, data: { can_manage_statuses: true, cycles: [{ ...cycle, cycle_id: ID, status: 'current' }] } });
    vi.mocked(projectHubApi.createProjectCycle).mockResolvedValue({ success: true });
    render(<UnifiedProjectHub workspaceId={ID} projectId={ID} section="cycles" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo ciclo' }));
    fireEvent.change(screen.getByLabelText('Nombre del ciclo'), { target: { value: cycle.name } });
    fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: cycle.start_date } });
    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: cycle.end_date } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ciclo' }));
    expect(await screen.findByRole('heading', { name: cycle.name })).toBeInTheDocument();
    expect(screen.getByText(/· Activo/)).toBeInTheDocument();
    expect(projectHubApi.createProjectCycle).toHaveBeenCalledExactlyOnceWith({ workspaceId: ID, projectId: ID, cycle });
  });

  it('muestra el actor en Actividad y las tareas por responsable y ciclo visible en Métricas', async () => {
    vi.mocked(projectHubApi.analytics).mockResolvedValue({ success: true, data: {
      tasks: { total: 3, completed: 1, cancelled: 1, overdue: 0, workload: { [ID]: 2 },
        by_cycle: { [EVIDENCE]: { total: 2, completed: 1, cancelled: 1 }, [ID]: { total: 1, completed: 0, cancelled: 0 } } },
      recent_activity: [{ activity_id: EVIDENCE, action: 'cycle.created', actor: { display_name: 'Persona de QA' }, created_at: '2026-12-09' }],
    } });
    vi.mocked(projectHubApi.getTaskOptions).mockResolvedValue({ success: true, data: {
      assignees: [{ user_id: ID, user: { display_name: 'Persona de QA' } }],
      cycles: [{ cycle_id: EVIDENCE, name: 'Ciclo de QA' }],
    } });
    const view = render(<UnifiedProjectHub workspaceId={ID} projectId={ID} section="activity" />);
    expect(await screen.findByText('Ciclo creado')).toBeInTheDocument();
    expect(screen.getByText(/Persona de QA · /)).toBeInTheDocument();
    view.rerender(<UnifiedProjectHub workspaceId={ID} projectId={ID} section="metrics" />);
    expect(await screen.findByText('50 %')).toBeInTheDocument();
    expect(await screen.findByText('Persona de QA')).toBeInTheDocument();
    expect(await screen.findByText('Ciclo de QA')).toBeInTheDocument();
    expect(screen.getByText('1 de 1 completadas · 100 %')).toBeInTheDocument();
    expect(screen.queryByText('0 de 1 completadas · 0 %')).toBeNull();
  });

  it('edita sólo los campos modificados y conserva el borrador al detectar una revisión obsoleta', async () => {
    const revision = '2026-12-04T18:00:00Z';
    const project = { project_id: ID, workspace_id: ID, project_name: 'Proyecto editable', project_key: 'PR',
      project_status: 'active', completion_percentage: 0, updated_at: revision, role: 'owner', health_status: 'none', priority_level: 'medium' };
    vi.mocked(projectHubApi.getProject).mockResolvedValue({ success: true, data: project });
    vi.mocked(projectHubApi.updateProject).mockResolvedValueOnce({ success: false, code: 'CONFLICT', error: 'El proyecto cambió.' })
      .mockImplementationOnce(async () => {
        vi.mocked(projectHubApi.getProject).mockResolvedValue({ success: true, data: { ...project, project_name: 'Nombre nuevo' } });
        return { success: true };
      });
    render(<UnifiedProjectHub workspaceId={ID} projectId={ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar proyecto' }));
    fireEvent.change(screen.getByLabelText('Nombre del proyecto'), { target: { value: 'Nombre nuevo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El proyecto cambió.');
    expect(screen.getByLabelText('Nombre del proyecto')).toHaveValue('Nombre nuevo');
    expect(projectHubApi.updateProject).toHaveBeenCalledWith(ID, ID, { name: 'Nombre nuevo', expected_updated_at: revision });

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('heading', { name: 'Nombre nuevo' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Editar proyecto' })).toBeNull();
  });

  it('ofrece copia sólo para uploads ready y cancela la operación pendiente al desmontar', async () => {
    const view = render(<UnifiedProjectHub workspaceId={ID} projectId={ID} />); fireEvent.click(await openSources());
    expect(screen.queryByRole('button', { name: 'Editar proyecto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Añadir tarea' })).toBeNull(); expect(screen.queryByRole('button', { name: 'Añadir colaborador' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Guardar copia' })).toHaveLength(1);
    expect(projectHubApi.downloadFile).toHaveBeenCalledWith(ID, ID, EVIDENCE, expect.any(String));
    expect(screen.getByRole('button', { name: 'Guardar copia' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar descarga' }));
    await waitFor(() => expect(projectHubApi.cancelDownload).toHaveBeenCalledOnce());
    await act(async () => { resolve({ success: false, cancelled: true, recoveryRequired: true, data: { saved: true, bytes: 4 } }); });
    expect(screen.getByRole('status')).toHaveTextContent('se guardó antes');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar copia' })); view.unmount();
    expect(projectHubApi.cancelDownload).toHaveBeenCalledTimes(2); resolve({ success: false, cancelled: true });
  });
  it('cambiar destino retira lista y acción antiguas antes de cargar el nuevo proyecto', async () => {
    const view = render(<UnifiedProjectHub workspaceId={ID} projectId={ID} />); fireEvent.click(await openSources());
    vi.mocked(projectHubApi.getProject).mockImplementationOnce(() => new Promise(() => {}));
    view.rerender(<UnifiedProjectHub workspaceId={ID} projectId={EVIDENCE} />);
    expect(screen.getByText('Cargando proyecto…')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Guardar copia' })).toBeNull();
    expect(screen.queryByText('Archivo listo')).toBeNull(); expect(projectHubApi.cancelDownload).toHaveBeenCalledOnce();
    await act(async () => { resolve({ success: true, data: { saved: true, bytes: 4 } }); });
    expect(screen.getByRole('status')).toHaveTextContent('Cargando proyecto…');
  });
});
