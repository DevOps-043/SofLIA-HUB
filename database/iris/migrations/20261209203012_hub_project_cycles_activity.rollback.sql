-- Instancia: IRIS. Retira el contrato nuevo y conserva los ciclos y eventos guardados.
BEGIN;
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_projects;
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.task_issues;
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_milestones;
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_project_evidence;
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_project_members;
DROP FUNCTION IF EXISTS hub_private.record_project_activity_v1();
DROP INDEX IF EXISTS public.hub_project_activity_recent_v1;
DROP POLICY IF EXISTS hub_project_activity_read_v1 ON public.pm_project_activity;
DROP POLICY IF EXISTS hub_project_cycle_read_v1 ON public.task_cycles;
DROP FUNCTION IF EXISTS public.hub_create_project_cycle_v1(uuid, uuid, text, date, date);
DROP FUNCTION IF EXISTS hub_private.create_project_cycle_v1(uuid, uuid, text, date, date);
NOTIFY pgrst, 'reload schema';
COMMIT;
