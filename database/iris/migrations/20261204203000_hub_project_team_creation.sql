-- Instancia: IRIS. Requiere el verificador de Learning y las políticas de proyectos.
-- Alta atómica y lectura de equipos por espacio. Reejecutable, sin modificar filas existentes.
-- Rollback: 20261204203000_hub_project_team_creation.rollback.sql.
BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE oid IN ('public.teams'::regclass, 'public.team_members'::regclass)
    AND (NOT relrowsecurity OR relforcerowsecurity))
  THEN RAISE EXCEPTION 'Revisa la configuración de RLS de equipos antes de aplicar.'; END IF;
END $$;

CREATE OR REPLACE FUNCTION hub_private.team_visible_v1(p_team uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT hub_private.actor_v1() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.teams t
    WHERE t.team_id = p_team AND t.status = 'active' AND hub_private.workspace_v1(t.workspace_id)
      AND (t.visibility <> 'private' OR t.owner_id = hub_private.actor_v1()
        OR hub_private.scope_v1()->>'role' IN ('owner', 'admin')
        OR EXISTS (SELECT 1 FROM public.team_members m WHERE m.team_id = t.team_id
          AND m.user_id = hub_private.actor_v1() AND m.is_active))
  );
$$;

-- La escritura privilegiada vive fuera del esquema expuesto. Los clientes no
-- reciben permisos directos para saltarse la creación del propietario y las fases.
CREATE OR REPLACE FUNCTION hub_private.create_project_team_v1(
  p_workspace uuid, p_project uuid, p_revision timestamptz,
  p_name text, p_description text, p_visibility text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := hub_private.actor_v1();
  project_row public.pm_projects%ROWTYPE;
  team_row public.teams%ROWTYPE;
BEGIN
  IF actor IS NULL OR (hub_private.scope_v1()->>'role' IN ('owner', 'admin')) IS NOT TRUE
    OR NOT hub_private.workspace_v1(p_workspace) OR NOT hub_private.project_v1(p_project, 'admin')
  THEN RAISE insufficient_privilege; END IF;

  IF (length(btrim(p_name)) BETWEEN 1 AND 255) IS NOT TRUE
    OR length(p_description) > 20000
    OR (p_visibility IN ('public', 'private', 'internal')) IS NOT TRUE
  THEN RAISE invalid_parameter_value; END IF;

  SELECT * INTO project_row FROM public.pm_projects
    WHERE project_id = p_project AND workspace_id = p_workspace AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  IF p_revision IS NULL OR project_row.updated_at IS DISTINCT FROM p_revision
    OR project_row.team_id IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.task_issues WHERE project_id = p_project)
  THEN RAISE SQLSTATE 'PT409' USING MESSAGE = 'El proyecto cambió o ya tiene equipo o tareas.'; END IF;

  INSERT INTO public.teams (workspace_id, owner_id, name, slug, description, visibility)
    VALUES (p_workspace, actor, btrim(p_name), 'equipo-' || gen_random_uuid(), p_description, p_visibility)
    RETURNING * INTO team_row;
  INSERT INTO public.team_members (team_id, user_id, role, invited_by)
    VALUES (team_row.team_id, actor, 'owner', actor);
  INSERT INTO public.task_statuses (team_id, name, status_type, position, is_default, is_closed) VALUES
    (team_row.team_id, 'Por hacer', 'todo', 0, true, false),
    (team_row.team_id, 'En curso', 'in_progress', 1, false, false),
    (team_row.team_id, 'En revisión', 'in_review', 2, false, false),
    (team_row.team_id, 'Completada', 'done', 3, false, true),
    (team_row.team_id, 'Cancelada', 'cancelled', 4, false, true);
  UPDATE public.pm_projects SET team_id = team_row.team_id, updated_at = clock_timestamp()
    WHERE project_id = p_project AND workspace_id = p_workspace;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT409' USING MESSAGE = 'No se pudo asignar el equipo al proyecto.'; END IF;
  RETURN to_jsonb(team_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.hub_create_project_team_v1(
  p_workspace uuid, p_project uuid, p_revision timestamptz,
  p_name text, p_description text, p_visibility text
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT hub_private.create_project_team_v1(p_workspace, p_project, p_revision, p_name, p_description, p_visibility);
$$;

REVOKE ALL ON FUNCTION hub_private.team_visible_v1(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION hub_private.create_project_team_v1(uuid, uuid, timestamptz, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.hub_create_project_team_v1(uuid, uuid, timestamptz, text, text, text) FROM PUBLIC, anon, authenticated;
-- PostgREST usa anon para la clave pública de IRIS. El verificador de Learning
-- establece la identidad efectiva de ambas rutas antes de invocar la función.
GRANT EXECUTE ON FUNCTION hub_private.team_visible_v1(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hub_private.create_project_team_v1(uuid, uuid, timestamptz, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_create_project_team_v1(uuid, uuid, timestamptz, text, text, text) TO anon, authenticated;

DROP POLICY IF EXISTS hub_project_team_read_v1 ON public.teams;
CREATE POLICY hub_project_team_read_v1 ON public.teams FOR SELECT TO anon, authenticated
  USING (hub_private.team_visible_v1(team_id));
DROP POLICY IF EXISTS hub_project_team_member_read_v1 ON public.team_members;
CREATE POLICY hub_project_team_member_read_v1 ON public.team_members FOR SELECT TO anon, authenticated
  USING (is_active AND hub_private.team_visible_v1(team_id));

NOTIFY pgrst, 'reload schema';
COMMIT;
