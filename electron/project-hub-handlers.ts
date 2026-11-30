import { ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import { getProjectHubApiService, type ProjectHubApiService, type ProjectHubOperationAuthorization } from './project-hub';
import { AppCallerSessionError, trustedAppCaller } from './ipc/caller-authorization';
import { projectHubInputs, projectHubSnapshot } from '../src/shared/project-hub';
import { projectHubReviewTarget } from './project-hub/ipc-review';
import { createLogger } from './utils/logger';
import { withCorrelation } from './utils/correlation';
import { registerProjectHubUploadHandlers } from './project-hub/upload-handlers';
import { registerProjectHubDownloadHandlers } from './project-hub/download-handlers';
import { ProjectFileOperations } from './project-hub/file-operations';
import { registerProjectCreationHandlers } from './project-hub/creation-handlers';
import type { CalendarService } from './calendar-service';
import { isExplicitBrowserBookmark } from './project-hub/browser-bookmark';

const log = createLogger('project-hub-ipc');

export function registerProjectHubHandlers(
  service: ProjectHubApiService = getProjectHubApiService(),
  getWindow?: () => BrowserWindow | null,
  calendar?: CalendarService,
): void {
  const windows = () => [getWindow?.() ?? null];
  const register = <T>(channel: string, schema: z.ZodType<T>, mutation: boolean,
    operation: (input: T, authorization: ProjectHubOperationAuthorization) => unknown | Promise<unknown>, empty = false) => {
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]) => withCorrelation(async () => {
      let caller: ReturnType<typeof trustedAppCaller> | undefined;
      let invoked = false;
      try {
        caller = trustedAppCaller(event, windows); caller.assert();
        if (!caller.parent || !caller.userId) throw new Error('Contexto no disponible.');
        let input: T;
        try {
          if (args.length !== (empty ? 0 : 1)) throw new Error('Argumentos inválidos.');
          input = schema.parse(empty ? undefined : projectHubSnapshot(args[0]));
        } catch { return { success: false, code: 'INVALID_PAYLOAD', error: 'Solicitud Project Hub inválida o excesiva.' }; }
        const authorization: ProjectHubOperationAuthorization = { userId: caller.userId, assertCurrent: caller.assert, signal: caller.signal };
        if (mutation && !(channel === 'project-hub:add-evidence' && isExplicitBrowserBookmark(input))) await projectHubReviewTarget(service, input, authorization);
        caller.assert(); invoked = true;
        const result = await operation(input, authorization); caller.assert();
        log.info({ channel, success: Boolean(result && typeof result === 'object' && 'success' in result && result.success === true) }, 'Solicitud Project Hub procesada.');
        if (mutation && result && typeof result === 'object' && 'success' in result && result.success === false
          && 'code' in result && (['TIMEOUT', 'UNAVAILABLE', 'INVALID_RESPONSE', 'SESSION_CHANGED'].includes(String(result.code)) || /^HTTP_5\d\d$/.test(String(result.code)))) {
          return { ...result, uncertain: true, recoveryRequired: true };
        }
        return result;
      } catch (error) {
        if (!mutation && error instanceof AppCallerSessionError) {
          return { success: false, code: error.code, error: error.code === 'SOFIA_SESSION_PENDING'
            ? 'Esperando la verificación de la sesión SOFIA.'
            : 'La sesión cambió mientras se consultaba Project Hub.' };
        }
        log.warn({ channel }, 'Solicitud Project Hub rechazada o sin resultado verificable.');
        return { success: false, code: 'IPC_DENIED', error: mutation
          ? 'No se pudo completar la operación. Revisa la sesión y los datos.'
          : 'No se pudo consultar Project Hub desde esta ventana.',
          ...(invoked && mutation ? { uncertain: true, recoveryRequired: true } : {}) };
      } finally { caller?.dispose(); }
    }));
  };
  register('project-hub:status', z.undefined(), false, async (_input, auth) => ({ success: true, data: await service.getStatus(auth) }), true);
  register('project-hub:retry-auth', z.undefined(), false, (_input, auth) => service.retryAuthentication(auth), true);
  register('project-hub:list-projects', projectHubInputs.listProjects, false, (input, auth) => service.listProjects(input, auth));
  register('project-hub:create-project', projectHubInputs.createProject, true, (input, auth) => service.createProject(input, auth));
  register('project-hub:get-project', projectHubInputs.getProject, false, (input, auth) => service.getProject(input, auth));
  register('project-hub:update-project', projectHubInputs.updateProject, true, (input, auth) => service.updateProject(input, auth));
  register('project-hub:list-tasks', projectHubInputs.listTasks, false, (input, auth) => service.listTasks(input, auth));
  register('project-hub:create-task', projectHubInputs.createTask, true, (input, auth) => service.createTask(input, auth));
  register('project-hub:update-task', projectHubInputs.updateTask, true, (input, auth) => service.updateTask(input, auth));
  register('project-hub:list-members', projectHubInputs.listMembers, false, (input, auth) => service.listMembers(input, auth));
  register('project-hub:add-member', projectHubInputs.addMember, true, (input, auth) => service.addMember(input, auth));
  register('project-hub:update-member', projectHubInputs.updateMember, true, (input, auth) => service.updateMember(input, auth));
  register('project-hub:remove-member', projectHubInputs.removeMember, true, (input, auth) => service.removeMember(input, auth));
  register('project-hub:list-evidence', projectHubInputs.listEvidence, false, (input, auth) => service.listEvidence(input, auth));
  register('project-hub:get-evidence', projectHubInputs.getEvidence, false, (input, auth) => service.getEvidence(input, auth));
  register('project-hub:add-evidence', projectHubInputs.addEvidence, true, (input, auth) => service.addEvidence(input, auth));
  register('project-hub:get-analytics', projectHubInputs.getAnalytics, false, (input, auth) => service.getAnalytics(input, auth));
  register('project-hub:create-browser-collection', projectHubInputs.createBrowserCollection, true, (input, auth) => service.createBrowserCollection(input, auth));
  register('project-hub:import-meeting', projectHubInputs.importMeeting, true, (input, auth) => service.importMeeting(input, auth));
  register('project-hub:get-task-options', projectHubInputs.getTaskOptions, false, (input, auth) => service.getTaskOptions(input, auth));
  register('project-hub:archive-task', projectHubInputs.archiveTask, true, (input, auth) => service.archiveTask(input, auth));
  register('project-hub:list-milestones', projectHubInputs.listMilestones, false, (input, auth) => service.listMilestones(input, auth));
  register('project-hub:create-milestone', projectHubInputs.createMilestone, true, (input, auth) => service.createMilestone(input, auth));
  register('project-hub:update-milestone', projectHubInputs.updateMilestone, true, (input, auth) => service.updateMilestone(input, auth));
  register('project-hub:cancel-milestone', projectHubInputs.cancelMilestone, true, (input, auth) => service.cancelMilestone(input, auth));
  register('project-hub:get-project-team', projectHubInputs.getProjectTeam, false, (input, auth) => service.getProjectTeam(input, auth));
  register('project-hub:assign-project-team', projectHubInputs.assignProjectTeam, true, (input, auth) => service.assignProjectTeam(input, auth));
  register('project-hub:create-project-team', projectHubInputs.createProjectTeam, true, (input, auth) => service.createProjectTeam(input, auth));
  register('project-hub:update-project-team', projectHubInputs.updateProjectTeam, true, (input, auth) => service.updateProjectTeam(input, auth));
  register('project-hub:add-team-member', projectHubInputs.addTeamMember, true, (input, auth) => service.addTeamMember(input, auth));
  register('project-hub:update-team-member', projectHubInputs.updateTeamMember, true, (input, auth) => service.updateTeamMember(input, auth));
  register('project-hub:remove-team-member', projectHubInputs.removeTeamMember, true, (input, auth) => service.removeTeamMember(input, auth));
  register('project-hub:list-documents', projectHubInputs.listDocuments, false, (input, auth) => service.listDocuments(input, auth));
  register('project-hub:create-document', projectHubInputs.createDocument, true, (input, auth) => service.createDocument(input, auth));
  register('project-hub:update-document', projectHubInputs.updateDocument, true, (input, auth) => service.updateDocument(input, auth));
  register('project-hub:remove-document', projectHubInputs.removeDocument, true, (input, auth) => service.removeDocument(input, auth));
  register('project-hub:update-evidence', projectHubInputs.updateEvidence, true, (input, auth) => service.updateEvidence(input, auth));
  register('project-hub:archive-evidence', projectHubInputs.archiveEvidence, true, (input, auth) => service.archiveEvidence(input, auth));
  register('project-hub:get-task-detail', projectHubInputs.getTaskDetail, false, (input, auth) => service.getTaskDetail(input, auth));
  register('project-hub:add-task-comment', projectHubInputs.addTaskComment, true, (input, auth) => service.addTaskComment(input, auth));
  register('project-hub:list-task-documents', projectHubInputs.listTaskDocuments, false, (input, auth) => service.listTaskDocuments(input, auth));
  register('project-hub:create-task-document', projectHubInputs.createTaskDocument, true, (input, auth) => service.createTaskDocument(input, auth));
  register('project-hub:update-task-document', projectHubInputs.updateTaskDocument, true, (input, auth) => service.updateTaskDocument(input, auth));
  register('project-hub:remove-task-document', projectHubInputs.removeTaskDocument, true, (input, auth) => service.removeTaskDocument(input, auth));
  register('project-hub:create-task-label', projectHubInputs.createTaskLabel, true, (input, auth) => service.createTaskLabel(input, auth));
  const files = new ProjectFileOperations();
  registerProjectHubUploadHandlers(service, windows, files);
  registerProjectHubDownloadHandlers(service, windows, files);
  registerProjectCreationHandlers(service, windows, calendar);
}
