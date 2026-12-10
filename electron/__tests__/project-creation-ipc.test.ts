import { reviewInApp } from '../ipc/in-app-review';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app, dialog, ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { registerProjectCreationHandlers } from '../project-hub/creation-handlers';
import { resetAuthStateForTests, setAuthState } from '../main/auth-state';
import { setOrganizationContext } from '../main/organization-context';
import { exposeProjectHubApi } from '../preload/project-hub-api';
import { createSafeIpc } from '../preload/safe-ipc';
import { projectHubApi } from '../../src/services/project-hub-api';
import type { ProjectHubApiService } from '../project-hub/service';

const fixtures = vi.hoisted(() => ({ resolve: vi.fn(), select: vi.fn(), create: vi.fn(), location: vi.fn(), recover: vi.fn(), cloudCreate: vi.fn(), cloudFiles: vi.fn(), selectedFile: vi.fn(), preview: vi.fn(), getProject: vi.fn(), createDocument: vi.fn() }));
vi.mock('../project-hub/cloud-storage', () => ({ createProjectCloudStorage: () => ({ storage: { createFolder: fixtures.cloudCreate, folders: fixtures.cloudFiles, selectedFile: fixtures.selectedFile } }) }));
vi.mock('../project-hub/location-files', () => ({ ProjectLocationFilesService: class { preview = fixtures.preview; } }));
vi.mock('../project-hub/organization', () => ({ resolveProjectOrganization: fixtures.resolve }));
vi.mock('../project-hub/project-creation', () => ({ ProjectCreationService: class { selectFolder = fixtures.select; create = fixtures.create; location = fixtures.location; recoverLocalFolder = fixtures.recover; } }));
const id = randomUUID();
let event: IpcMainInvokeEvent;
let window: BrowserWindow;
const handler = (channel: string) => (ipcMain as unknown as { _getHandler: (channel: string) => (event: IpcMainInvokeEvent, ...input: unknown[]) => Promise<unknown> })._getHandler(channel);
beforeEach(() => {
  vi.clearAllMocks(); resetAuthStateForTests(); setAuthState({ authenticated: true, userId: 'usuario-qa' });
  const sender = Object.assign(new EventEmitter(), { mainFrame: { url: pathToFileURL(path.join(app.getAppPath(), 'dist', 'index.html')).href }, isDestroyed: () => false });
  window = { webContents: sender, isDestroyed: () => false } as unknown as BrowserWindow;
  event = { sender, senderFrame: sender.mainFrame } as unknown as IpcMainInvokeEvent;
  fixtures.resolve.mockResolvedValue({ workspaceId: id, name: 'Empresa', role: 'owner' });
  vi.mocked(dialog.showOpenDialog).mockResolvedValue({ canceled: false, filePaths: ['C:\\Proyectos'] });
  fixtures.select.mockResolvedValue({ selectionId: id, path: 'C:\\Proyectos', folders: [] });
  fixtures.create.mockResolvedValue({ success: true, data: { project_id: id, workspace_id: id } });
  fixtures.location.mockResolvedValue({ mode: 'cloud', additionalFolders: [] });
  fixtures.cloudCreate.mockResolvedValue({ provider: 'google_drive', selectionId: id, accountEmail: 'demo@example.test', name: 'Referencias' });
  fixtures.cloudFiles.mockResolvedValue({ files: [{ selectionId: id, name: 'Guía.pdf' }], folders: [] });
  fixtures.selectedFile.mockResolvedValue({ id: 'drive-file', name: 'Guía.pdf', folder: false, mimeType: 'application/pdf' });
  fixtures.preview.mockResolvedValue({ name: 'nota.txt', mimeType: 'text/plain', base64: 'SG9sYQ==' });
  fixtures.getProject.mockResolvedValue({ success: true, data: { project_id: id, project_name: 'Proyecto' } });
  fixtures.createDocument.mockResolvedValue({ success: true });
  vi.mocked(reviewInApp).mockResolvedValue({ response: 1, checkboxChecked: false });
  registerProjectCreationHandlers({ getProject: fixtures.getProject, createDocument: fixtures.createDocument } as unknown as ProjectHubApiService, () => [window]);
});
afterEach(() => { resetAuthStateForTests(); setOrganizationContext(null, null); vi.unstubAllGlobals(); });

describe('Contrato completo de creación configurada', () => {
  it('recupera una carpeta por el selector nativo y no recibe rutas del renderer', async () => {
    fixtures.recover.mockResolvedValue({ success: true, data: { mode: 'local' } });
    const invoke = vi.fn((channel: string, ...input: unknown[]) => handler(channel)(event, ...input));
    const ipc = createSafeIpc({ invoke, send: vi.fn(), on: vi.fn(), off: vi.fn(), removeAllListeners: vi.fn() });
    let bridge: unknown;
    exposeProjectHubApi({ exposeInMainWorld: (_key, value) => { bridge = value; } }, ipc);
    vi.stubGlobal('window', { projectHubApi: bridge });
    const target = { workspaceId: id, projectId: id };

    expect(await projectHubApi.recoverLocalFolder(target)).toMatchObject({ success: true });
    expect(dialog.showOpenDialog).toHaveBeenCalledWith(window, expect.objectContaining({ properties: ['openDirectory'] }));
    expect(fixtures.recover).toHaveBeenCalledWith(target, expect.any(String), expect.objectContaining({ userId: 'usuario-qa' }));
    expect(await handler('project-hub:recover-local-folder')(event, { ...target, path: 'ruta ajena' })).toMatchObject({ code: 'INVALID_PAYLOAD' });
    vi.mocked(dialog.showOpenDialog).mockResolvedValueOnce({ canceled: true, filePaths: [] });
    expect(await projectHubApi.recoverLocalFolder(target)).toMatchObject({ cancelled: true });
    vi.mocked(dialog.showOpenDialog).mockImplementationOnce(async () => {
      setOrganizationContext('usuario-qa', randomUUID());
      return { canceled: false, filePaths: ['C:/Otra'] };
    });
    expect(await projectHubApi.recoverLocalFolder(target)).toMatchObject({ success: false });
    expect(fixtures.recover).toHaveBeenCalledOnce();
  });

  it('lista Drive, vincula una selección verificada y lee una vista previa a través de las cuatro capas', async () => {
    const invoke = vi.fn((channel: string, ...input: unknown[]) => handler(channel)(event, ...input));
    const ipc = createSafeIpc({ invoke, send: vi.fn(), on: vi.fn(), off: vi.fn(), removeAllListeners: vi.fn() });
    let bridge: unknown; exposeProjectHubApi({ exposeInMainWorld: (_key, value) => { bridge = value; } }, ipc);
    vi.stubGlobal('window', { projectHubApi: bridge });
    expect(await projectHubApi.cloudFiles({ provider: 'google_drive' })).toMatchObject({ success: true });
    expect(fixtures.cloudFiles).toHaveBeenCalledWith({ provider: 'google_drive' }, expect.objectContaining({ userId: 'usuario-qa' }), true);
    expect(await projectHubApi.linkCloudFile({ workspaceId: id, projectId: id, selectionId: id })).toMatchObject({ success: true });
    expect(fixtures.createDocument).toHaveBeenCalledWith(expect.objectContaining({ document: expect.objectContaining({ name: 'Guía.pdf', external_id: 'drive-file' }) }), expect.objectContaining({ userId: 'usuario-qa' }));
    expect(await projectHubApi.previewLocationFile({ workspaceId: id, projectId: id, fileId: 'nota.txt' })).toMatchObject({ success: true, data: { mimeType: 'text/plain' } });
    expect(await handler('project-hub:link-cloud-file')(event, { workspaceId: id, projectId: id, selectionId: 'raw-drive-id' })).toMatchObject({ code: 'INVALID_PAYLOAD' });
    vi.mocked(reviewInApp).mockResolvedValueOnce({ response: 0, checkboxChecked: false });
    expect(await projectHubApi.linkCloudFile({ workspaceId: id, projectId: id, selectionId: id })).toMatchObject({ cancelled: true });
    expect(fixtures.createDocument).toHaveBeenCalledOnce();
  });
  it('crear carpeta recorre las cuatro capas y rechaza nombres con rutas', async () => {
    const invoke = vi.fn((channel: string, ...input: unknown[]) => handler(channel)(event, ...input));
    const ipc = createSafeIpc({ invoke, send: vi.fn(), on: vi.fn(), off: vi.fn(), removeAllListeners: vi.fn() });
    let bridge: unknown; exposeProjectHubApi({ exposeInMainWorld: (_key, value) => { bridge = value; } }, ipc);
    vi.stubGlobal('window', { projectHubApi: bridge });
    const input = { provider: 'google_drive' as const, selectionId: id, operationId: id, name: 'Referencias' };
    expect(await projectHubApi.createCloudFolder(input)).toMatchObject({ success: true, data: { name: 'Referencias' } });
    expect(fixtures.cloudCreate).toHaveBeenCalledWith(input, expect.objectContaining({ userId: 'usuario-qa' }));
    expect(await projectHubApi.createCloudFolder({ ...input, name: '../privado' })).toMatchObject({ code: 'INVALID_PAYLOAD' });
    expect(fixtures.cloudCreate).toHaveBeenCalledOnce();
  });
  it('recorre wrapper, preload, allowlist, handler y servicio sin ventana adicional', async () => {
    const invoke = vi.fn((channel: string, ...input: unknown[]) => handler(channel)(event, ...input));
    const ipc = createSafeIpc({ invoke, send: vi.fn(), on: vi.fn(), off: vi.fn(), removeAllListeners: vi.fn() });
    let bridge: unknown;
    exposeProjectHubApi({ exposeInMainWorld: (_key, value) => { bridge = value; } }, ipc);
    vi.stubGlobal('window', { projectHubApi: bridge });
    expect(await projectHubApi.resolveOrganization(id)).toMatchObject({ success: true, data: { workspaceId: id } });
    expect(await projectHubApi.selectFolder()).toMatchObject({ success: true });
    expect(dialog.showOpenDialog).toHaveBeenCalledWith(window, expect.objectContaining({ properties: ['openDirectory', 'createDirectory'], buttonLabel: 'Usar esta carpeta' }));
    const input = { operationId: id, organizationId: id, name: 'Nuevo', storage: { mode: 'local' as const, parentSelectionId: id }, additionalSelectionIds: [] };
    expect(await projectHubApi.createConfigured(input)).toMatchObject({ success: true });
    expect(await projectHubApi.getLocation({ workspaceId: id, projectId: id })).toMatchObject({ success: true });
    expect(fixtures.create).toHaveBeenCalledWith(input, expect.objectContaining({ userId: 'usuario-qa', assertCurrent: expect.any(Function) }));
    expect(invoke.mock.calls.map(call => call[0])).toEqual(['project-hub:resolve-organization', 'project-hub:select-folder', 'project-hub:create-configured', 'project-hub:get-location']);
  });
  it.each(['sesión', 'subframe', 'origen', 'ventana'])('deniega contexto inválido antes de usar el servicio: %s', async mode => {
    if (mode === 'sesión') setAuthState({ authenticated: false, userId: null });
    if (mode === 'subframe') event = { ...event, senderFrame: {} } as IpcMainInvokeEvent;
    if (mode === 'origen') Object.assign(event.senderFrame!, { url: 'https://externo.test' });
    if (mode === 'ventana') registerProjectCreationHandlers({} as ProjectHubApiService, () => []);
    expect(await handler('project-hub:resolve-organization')(event, { organizationId: id })).toMatchObject({ success: false });
    expect(fixtures.resolve).not.toHaveBeenCalled();
  });
  it('rechaza IDs, rutas inyectadas, autoridad ajena y argumentos extra', async () => {
    expect(await handler('project-hub:select-folder')(event, {}, 'extra')).toMatchObject({ code: 'INVALID_PAYLOAD' });
    expect(await handler('project-hub:resolve-organization')(event, { organizationId: 'inválido' })).toMatchObject({ code: 'INVALID_PAYLOAD' });
    expect(await handler('project-hub:create-configured')(event, { operationId: id, organizationId: id, workspaceId: id, name: 'x', storage: { mode: 'local', path: 'C:\\otra' }, additionalSelectionIds: [] })).toMatchObject({ code: 'INVALID_PAYLOAD' });
    expect(fixtures.create).not.toHaveBeenCalled();
    expect(fixtures.select).not.toHaveBeenCalled();
  });
});
