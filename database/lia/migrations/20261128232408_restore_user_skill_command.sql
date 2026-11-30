-- Lia. Requiere el registro public.skills con sus políticas RLS de propietario.
-- Aditiva e idempotente. Las filas existentes conservan sus valores.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.skills ADD COLUMN IF NOT EXISTS command text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_skills_comando
  ON public.skills (user_id, command)
  WHERE command IS NOT NULL;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Reversión por incidencia: volver al cliente compatible y conservar
-- la columna para preservar los comandos guardados.
