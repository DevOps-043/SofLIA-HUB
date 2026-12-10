-- Instancia: IRIS. Requiere la federación del Hub y la migración de alta de equipos.
-- Agrega creación de ciclos y actividad de escrituras del Hub. No modifica filas históricas.
-- Rollback: 20261209203012_hub_project_cycles_activity.rollback.sql.
BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_class
    WHERE oid IN ('public.task_cycles'::regclass, 'public.pm_project_activity'::regclass)
      AND (NOT relrowsecurity OR relforcerowsecurity))
  THEN RAISE EXCEPTION 'Revisa la configuración de RLS de ciclos y actividad antes de aplicar.'; END IF;
END $$;

CREATE OR REPLACE FUNCTION hub_private.create_project_cycle_v1(
  p_workspace uuid, p_project uuid, p_name text, p_start date, p_end date
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := hub_private.actor_v1();
  selected_team uuid;
  cycle public.task_cycles%ROWTYPE;
BEGIN
  IF actor IS NULL OR NOT hub_private.workspace_v1(p_workspace)
    OR NOT hub_private.project_v1(p_project, 'admin')
  THEN RAISE insufficient_privilege; END IF;
  IF (length(btrim(p_name)) BETWEEN 1 AND 255) IS NOT TRUE
    OR p_start IS NULL OR p_end IS NULL OR NOT isfinite(p_start) OR NOT isfinite(p_end) OR p_start > p_end
  THEN RAISE invalid_parameter_value; END IF;

  SELECT team_id INTO selected_team FROM public.pm_projects
    WHERE project_id = p_project AND workspace_id = p_workspace AND archived_at IS NULL FOR UPDATE;
  IF selected_team IS NULL THEN RAISE SQLSTATE 'PT409' USING MESSAGE = 'El proyecto necesita un equipo principal.'; END IF;
  IF NOT hub_private.project_v1(p_project, 'admin') THEN RAISE insufficient_privilege; END IF;
  PERFORM 1 FROM public.teams t WHERE t.team_id = selected_team AND t.workspace_id = p_workspace AND t.status = 'active'
    AND (t.owner_id = actor OR hub_private.scope_v1()->>'role' IN ('owner','admin')
      OR EXISTS (SELECT FROM public.team_members m WHERE m.team_id = selected_team
        AND m.user_id = actor AND m.is_active AND m.role IN ('owner','admin'))) FOR UPDATE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;

  IF EXISTS (SELECT FROM public.task_cycles c WHERE c.team_id = selected_team
    AND c.name = btrim(p_name) AND c.start_date = p_start AND c.end_date = p_end)
  THEN RAISE SQLSTATE 'PT409' USING MESSAGE = 'Ya existe un ciclo con este nombre y fechas.'; END IF;
  INSERT INTO public.task_cycles (team_id, name, start_date, end_date, status, created_by)
    VALUES (selected_team, btrim(p_name), p_start, p_end,
      CASE WHEN p_start > CURRENT_DATE THEN 'upcoming' WHEN p_end < CURRENT_DATE THEN 'completed' ELSE 'active' END,
      actor) RETURNING * INTO cycle;
  INSERT INTO public.pm_project_activity (workspace_id, project_id, actor_user_id, action, entity_type, entity_id)
    VALUES (p_workspace, p_project, actor, 'cycle.created', 'cycle', cycle.cycle_id);
  RETURN to_jsonb(cycle);
END;
$$;

CREATE OR REPLACE FUNCTION public.hub_create_project_cycle_v1(
  p_workspace uuid, p_project uuid, p_name text, p_start date, p_end date
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT hub_private.create_project_cycle_v1(p_workspace, p_project, p_name, p_start, p_end);
$$;
REVOKE ALL ON FUNCTION hub_private.create_project_cycle_v1(uuid, uuid, text, date, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.hub_create_project_cycle_v1(uuid, uuid, text, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION hub_private.create_project_cycle_v1(uuid, uuid, text, date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_create_project_cycle_v1(uuid, uuid, text, date, date) TO anon, authenticated;

DROP POLICY IF EXISTS hub_project_cycle_read_v1 ON public.task_cycles;
CREATE POLICY hub_project_cycle_read_v1 ON public.task_cycles FOR SELECT TO anon, authenticated
  USING (hub_private.team_visible_v1(team_id));
DROP POLICY IF EXISTS hub_project_activity_read_v1 ON public.pm_project_activity;
CREATE POLICY hub_project_activity_read_v1 ON public.pm_project_activity FOR SELECT TO anon, authenticated
  USING (hub_private.workspace_v1(workspace_id) AND hub_private.project_v1(project_id));
CREATE INDEX IF NOT EXISTS hub_project_activity_recent_v1
  ON public.pm_project_activity (workspace_id, project_id, created_at DESC, activity_id DESC);

-- Solo cambios con identidad federada. No se persisten datos del formulario ni URLs.
CREATE OR REPLACE FUNCTION hub_private.record_project_activity_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := hub_private.actor_v1();
  project uuid := NEW.project_id;
  workspace uuid;
  entity uuid;
  kind text := TG_ARGV[0];
  action text := CASE WHEN TG_OP = 'INSERT' THEN 'created' ELSE 'updated' END;
  required_access text := CASE WHEN kind IN ('project', 'member', 'milestone') THEN 'admin' ELSE 'write' END;
BEGIN
  IF actor IS NULL OR project IS NULL THEN RETURN NEW; END IF;
  IF kind = 'project' THEN entity := project;
  ELSIF kind = 'task' THEN entity := NEW.issue_id;
  ELSIF kind = 'milestone' THEN entity := NEW.milestone_id;
  ELSIF kind = 'evidence' THEN entity := NEW.evidence_id;
  ELSIF kind = 'member' THEN entity := NEW.member_id;
  END IF;
  SELECT workspace_id INTO workspace FROM public.pm_projects WHERE project_id = project;
  IF entity IS NULL OR workspace IS NULL OR NOT hub_private.workspace_v1(workspace)
    OR NOT hub_private.project_v1(project, required_access)
  THEN RETURN NEW; END IF;
  INSERT INTO public.pm_project_activity (workspace_id, project_id, actor_user_id, action, entity_type, entity_id)
    VALUES (workspace, project, actor, kind || '.' || action, kind, entity);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION hub_private.record_project_activity_v1() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_projects;
CREATE TRIGGER hub_project_activity_v1 AFTER INSERT OR UPDATE ON public.pm_projects
  FOR EACH ROW EXECUTE FUNCTION hub_private.record_project_activity_v1('project');
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.task_issues;
CREATE TRIGGER hub_project_activity_v1 AFTER INSERT OR UPDATE ON public.task_issues
  FOR EACH ROW EXECUTE FUNCTION hub_private.record_project_activity_v1('task');
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_milestones;
CREATE TRIGGER hub_project_activity_v1 AFTER INSERT OR UPDATE ON public.pm_milestones
  FOR EACH ROW EXECUTE FUNCTION hub_private.record_project_activity_v1('milestone');
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_project_evidence;
CREATE TRIGGER hub_project_activity_v1 AFTER INSERT OR UPDATE ON public.pm_project_evidence
  FOR EACH ROW EXECUTE FUNCTION hub_private.record_project_activity_v1('evidence');
DROP TRIGGER IF EXISTS hub_project_activity_v1 ON public.pm_project_members;
CREATE TRIGGER hub_project_activity_v1 AFTER INSERT OR UPDATE ON public.pm_project_members
  FOR EACH ROW EXECUTE FUNCTION hub_private.record_project_activity_v1('member');

NOTIFY pgrst, 'reload schema';
COMMIT;
