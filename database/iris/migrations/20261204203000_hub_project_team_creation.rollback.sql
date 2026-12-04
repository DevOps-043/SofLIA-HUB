-- Instancia: IRIS. Retira el contrato y las políticas de lectura agregadas; conserva las filas.
BEGIN;
DROP POLICY IF EXISTS hub_project_team_member_read_v1 ON public.team_members;
DROP POLICY IF EXISTS hub_project_team_read_v1 ON public.teams;
DROP FUNCTION IF EXISTS public.hub_create_project_team_v1(uuid, uuid, timestamptz, text, text, text);
DROP FUNCTION IF EXISTS hub_private.create_project_team_v1(uuid, uuid, timestamptz, text, text, text);
DROP FUNCTION IF EXISTS hub_private.team_visible_v1(uuid);
NOTIFY pgrst, 'reload schema';
COMMIT;
