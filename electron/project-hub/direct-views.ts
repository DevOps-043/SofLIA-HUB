import { directData, directResult, directWrite, type DirectProjectContext, type ProjectRow } from './direct-context';
import { directPage } from './direct-projects';
import { ProjectHubError } from './session-contract';
import { taskDifficulty } from '../../src/shared/task-difficulty';
import { canManageTaskStatuses } from './task-status';
import { isProjectTaskOverdue } from '../../src/shared/project-task-dates';
import { cycleFields } from '../../src/shared/project-management';
import { directAdmin } from './direct-resources';

export async function directTaskOptions(context: DirectProjectContext, project: ProjectRow) {
  const iris = context.iris;
  const priorities = await directData(iris.from('task_priorities').select('*').order('level').limit(100), context);
  const workspaceMembers = await directData(iris.from('workspace_members').select('user_id,iris_role,user:account_users(user_id,display_name,email,avatar_url)').eq('workspace_id', context.workspace.id).eq('is_active', true).limit(1001), context);
  if ((workspaceMembers?.length ?? 0) > 1000) throw new ProjectHubError('LIMIT_REACHED', 'Hay demasiados integrantes para cargar este selector.');
  const projectMembers = await directData(iris.from('pm_project_members').select('user_id,project_role').eq('project_id', project.project_id).eq('membership_status', 'active').limit(1001), context);
  const users = new Set([project.created_by_user_id, ...(projectMembers ?? []).map(row => row.user_id)]);
  const members = (workspaceMembers ?? []).filter(row => users.has(row.user_id));
  const statuses = project.team_id ? await directData(iris.from('task_statuses').select('*').eq('team_id', project.team_id).order('position').limit(200), context) : [];
  const labels = project.team_id ? await directData(iris.from('task_labels').select('*').eq('team_id', project.team_id).order('name').limit(500), context) : [];
  const cycles = project.team_id ? await directData(iris.from('task_cycles').select('*').eq('team_id', project.team_id).order('start_date', { ascending: false }).order('cycle_id').limit(200), context) : [];
  return { data: { statuses: statuses ?? [], priorities: priorities ?? [], labels: labels ?? [], cycles: cycles ?? [], assignees: members, can_manage_statuses: await canManageTaskStatuses(context, project), can_manage_labels: ['owner', 'admin'].includes(String(project.role)) } };
}
export async function directCreateCycle(context: DirectProjectContext, project: ProjectRow, fields: unknown) {
  directAdmin(project);
  if (!project.team_id) throw new ProjectHubError('PROJECT_TEAM_REQUIRED', 'Asigna un equipo principal para crear ciclos.');
  if (!await canManageTaskStatuses(context, project)) throw new ProjectHubError('PROJECT_FORBIDDEN', 'Sólo quien administra el equipo principal puede crear ciclos.');
  const cycle = cycleFields.parse(fields);
  const data = await directWrite(context.iris.rpc('hub_create_project_cycle_v1', {
    p_workspace: context.workspace.id,
    p_project: project.project_id,
    p_name: cycle.name,
    p_start: cycle.start_date,
    p_end: cycle.end_date,
  }), context);
  return { data };
}
export async function directTeamView(context: DirectProjectContext, project: ProjectRow) {
  const teams = await directData(context.iris.from('teams').select('*').eq('workspace_id', context.workspace.id).eq('status', 'active').order('name').limit(501), context);
  if ((teams?.length ?? 0) > 500) throw new ProjectHubError('LIMIT_REACHED', 'Hay demasiados equipos para cargar este selector.');
  const ownTeams = await directData(context.iris.from('team_members').select('team_id,role').eq('user_id', context.actorId).eq('is_active', true).limit(1001), context);
  if ((ownTeams?.length ?? 0) > 1000) throw new ProjectHubError('LIMIT_REACHED', 'Hay demasiadas membresías de equipo para cargar esta vista.');
  const admin = ['owner', 'admin'].includes(context.role);
  const visible = (teams ?? []).filter(row => admin || row.visibility !== 'private' || row.owner_id === context.actorId || ownTeams?.some(member => member.team_id === row.team_id));
  const team = visible.find(row => row.team_id === project.team_id) ?? null;
  const members = team ? await directData(context.iris.from('team_members').select('*,user:account_users!team_members_user_id_fkey(user_id,display_name,email,avatar_url)').eq('team_id', team.team_id).eq('is_active', true).limit(1001), context) : [];
  const manager = admin || team?.owner_id === context.actorId || ownTeams?.some(row => row.team_id === team?.team_id && ['owner', 'admin'].includes(row.role)) === true;
  const canAssign = ['owner', 'admin'].includes(String(project.role));
  const directory = canAssign ? await directData(context.iris.from('workspace_members').select('user_id,user:account_users(user_id,display_name,email,avatar_url)').eq('workspace_id', context.workspace.id).eq('is_active', true).limit(1001), context) : [];
  return {
    data: {
      team, members: (members ?? []).slice(0, 1000), available: visible, directory: (directory ?? []).slice(0, 1000),
      restricted: !!project.team_id && !team, workspace_role: context.role, can_manage: manager,
      can_assign: canAssign, can_create: canAssign && admin && !project.team_id,
      partial: (members?.length ?? 0) > 1000 || (directory?.length ?? 0) > 1000,
    },
  };
}
const ANALYTICS_MAX_ROWS = 5_000;
const ANALYTICS_PAGE_SIZE = 500;

type AnalyticsQuery = {
  range(from: number, to: number): PromiseLike<{ data: unknown[] | null; count: number | null; error: { code?: string } | null }>;
};

async function completeAnalyticsRows(query: AnalyticsQuery, context: DirectProjectContext): Promise<ProjectRow[]> {
  const rows: ProjectRow[] = [];
  let expected: number | null = null;
  let size = ANALYTICS_PAGE_SIZE;
  do {
    const page = await directResult(query.range(rows.length, rows.length + size - 1), context);
    if (page.count === null || expected !== null && page.count !== expected || !Array.isArray(page.data)) {
      throw new ProjectHubError('DATABASE_UNAVAILABLE', 'Los datos cambiaron o no se pudo confirmar el total. Actualiza las métricas.');
    }
    expected = page.count;
    if (expected > ANALYTICS_MAX_ROWS) {
      throw new ProjectHubError('LIMIT_REACHED', 'No se pueden calcular totales completos con este volumen de datos.');
    }
    if (!page.data.length && rows.length < expected) {
      throw new ProjectHubError('DATABASE_UNAVAILABLE', 'La base de datos devolvió métricas incompletas. Actualiza el proyecto.');
    }
    rows.push(...page.data as ProjectRow[]);
    if (page.data.length) size = Math.min(size, page.data.length);
  } while (rows.length < expected);
  if (rows.length !== expected) throw new ProjectHubError('DATABASE_UNAVAILABLE', 'La base de datos devolvió métricas incompletas. Actualiza el proyecto.');
  return rows;
}

export async function directAnalytics(context: DirectProjectContext, projectId: string) {
  const [tasks, evidence] = await Promise.all([
    completeAnalyticsRows(context.iris.from('task_issues').select('issue_id,due_date,assignee_id,cycle_id,task_statuses(status_type,is_closed),task_priorities(level)', { count: 'exact' }).eq('project_id', projectId).is('archived_at', null).order('issue_id'), context),
    completeAnalyticsRows(context.iris.from('pm_project_evidence').select('evidence_id,evidence_type,pm_project_evidence_items(item_type)', { count: 'exact' }).eq('workspace_id', context.workspace.id).eq('project_id', projectId).is('archived_at', null).order('evidence_id'), context),
  ]);
  const statuses: Record<string, number> = {}; const priorities: Record<string, number> = {}; const workload: Record<string, number> = {}; const items: Record<string, number> = {};
  const cycles = new Map<string, { total: number; completed: number; cancelled: number }>();
  let completed = 0; let cancelled = 0; let overdue = 0;
  const now = new Date();
  for (const task of tasks ?? []) {
    const status = (Array.isArray(task.task_statuses) ? task.task_statuses[0] : task.task_statuses) as ProjectRow | null;
    const priority = (Array.isArray(task.task_priorities) ? task.task_priorities[0] : task.task_priorities) as ProjectRow | null;
    const key = String(status?.status_type ?? 'unknown'); statuses[key] = (statuses[key] ?? 0) + 1;
    const level = String(priority?.level ?? 'none'); priorities[level] = (priorities[level] ?? 0) + 1;
    if (key === 'done') completed++;
    if (key === 'cancelled') cancelled++;
    if (isProjectTaskOverdue(task.due_date, key, status?.is_closed, now)) overdue++;
    if (task.assignee_id) workload[String(task.assignee_id)] = (workload[String(task.assignee_id)] ?? 0) + 1;
    if (typeof task.cycle_id === 'string') {
      const counts = cycles.get(task.cycle_id) ?? { total: 0, completed: 0, cancelled: 0 };
      counts.total++;
      if (key === 'done') counts.completed++;
      if (key === 'cancelled') counts.cancelled++;
      cycles.set(task.cycle_id, counts);
    }
  }
  for (const row of evidence ?? []) for (const entry of Array.isArray(row.pm_project_evidence_items) ? row.pm_project_evidence_items : []) { const key = String((entry as ProjectRow).item_type); items[key] = (items[key] ?? 0) + 1; }
  const activity = await directData(context.iris.from('pm_project_activity').select('activity_id,action,created_at,actor:account_users!pm_project_activity_actor_user_id_fkey(display_name)').eq('workspace_id', context.workspace.id).eq('project_id', projectId).order('created_at', { ascending: false }).order('activity_id', { ascending: false }).limit(25), context);
  const total = tasks?.length ?? 0;
  const accountable = total - cancelled;
  return { data: { progress: accountable ? Math.round(completed / accountable * 100) : 0, tasks: { total, completed, cancelled, overdue, by_status: statuses, by_priority: priorities, workload, by_cycle: Object.fromEntries(cycles) }, evidence: { total: evidence?.length ?? 0, meetings: evidence?.filter(row => row.evidence_type === 'meeting').length ?? 0, decisions: items.decision ?? 0, agreements: items.agreement ?? 0, by_item_type: items }, recent_activity: activity ?? [] } };
}
export async function directReadCollection(context: DirectProjectContext, projectId: string, collection: string, params: URLSearchParams) {
  if (collection === 'tasks') {
    let query = context.iris.from('task_issues').select('*,task_statuses(status_id,name,status_type,color,is_closed),assignee:account_users!task_issues_assignee_id_fkey(user_id,display_name,avatar_url),task_issue_labels(label_id,task_labels(*))').eq('project_id', projectId).is('archived_at', null).order('created_at', { ascending: false }).order('issue_id');
    for (const [key, field] of [['statusId', 'status_id'], ['assigneeId', 'assignee_id'], ['priorityId', 'priority_id'], ['cycleId', 'cycle_id']] as const) { const value = params.get(key); if (value) query = query.eq(field, value); }
    const difficulty = params.get('difficulty');
    if (difficulty) {
      const level = taskDifficulty.parse(difficulty);
      if (level === 'unestimated') query = query.is('estimate_points', null);
      else if (level === 'low') query = query.lte('estimate_points', 2);
      else if (level === 'medium') query = query.gt('estimate_points', 2).lte('estimate_points', 5);
      else query = query.gt('estimate_points', 5);
    }
    return directPage(query, context, params, 'title');
  }
  if (collection === 'members') {
    const page = await directPage(context.iris.from('pm_project_members').select('*,user:account_users!pm_project_members_user_id_fkey(user_id,display_name,email,avatar_url)').eq('project_id', projectId).eq('membership_status', 'active').order('joined_at').order('member_id'), context, params);
    const project = await directData(context.iris.from('pm_projects').select('created_by_user_id,created_at').eq('workspace_id', context.workspace.id).eq('project_id', projectId).single(), context);
    if (!project) throw new ProjectHubError('NOT_FOUND', 'El proyecto ya no está disponible.');
    if (!params.get('cursor') && !page.data.some(row => row.user_id === project.created_by_user_id)) {
      const user = await directData(context.iris.from('account_users').select('user_id,display_name,email,avatar_url').eq('user_id', project.created_by_user_id).maybeSingle(), context);
      if (user) page.data.unshift({ member_id: `owner:${String(project.created_by_user_id)}`, user_id: project.created_by_user_id, project_role: 'owner', joined_at: project.created_at, user });
    }
    return page;
  }
  if (collection === 'milestones') return directPage(context.iris.from('pm_milestones').select('*').eq('project_id', projectId).order('sort_order').order('milestone_id'), context, params, 'milestone_name');
  if (collection === 'documents') return directPage(context.iris.from('pm_project_documents').select('*').eq('project_id', projectId).order('created_at', { ascending: false }).order('id'), context, params, 'name');
  if (collection === 'evidence') return directPage(context.iris.from('pm_project_evidence').select('*,pm_project_evidence_items(*)').eq('workspace_id', context.workspace.id).eq('project_id', projectId).is('archived_at', null).order('created_at', { ascending: false }).order('evidence_id'), context, params, 'title');
  throw new ProjectHubError('INVALID_PAYLOAD', 'Colección de proyectos desconocida.');
}
