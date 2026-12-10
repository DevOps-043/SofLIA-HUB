## Why

El QA del taller «IA en la educación: diseña una actividad de aula» necesitó SQL para reasignar y reprogramar una sesión histórica. La asignación del curso y la sesión son independientes y el producto no explica ni permite resolver esa diferencia.

## What Changes

- Mostrar instructor del curso y de la sesión, con diagnóstico limitado por rol.
- Añadir confirmación administrativa para reasignar y reprogramar sesiones elegibles conservando el aula.
- Revalidar permisos e instructor destino en una transacción con control de versión y auditoría.
- Registrar inicio/fin de Video SDK solo mediante eventos auténticos y reflejar su confirmación en Hub.
- Cubrir Academy y los contratos de agenda/estudio de Hub con regresiones sintéticas.
- Registrar cobertura y brechas en la matriz. La fase 2 corrige «Sesión conectada» frente a «Horario en curso · sin iniciar» mediante confirmación firmada de Video SDK.
- Fase 4: guiar «Programar sesión» en Academy hacia las plantillas aprobadas del curso o su sesión ya vinculada y reservar la plantilla antes de cualquier efecto externo, sin sustituir vínculos históricos.

## Capabilities

### New Capabilities

- `academy-session-administration`: consulta, edición administrativa y confirmación del ciclo de vida de sesiones.
- `academy-hybrid-scheduling-guidance`: diagnóstico previo por curso, acceso a la plantilla vigente y programación sin duplicados por reintento o concurrencia.

### Modified Capabilities

Ninguna. Los contratos públicos de catálogo y estudio de Hub se conservan.

## Impact

Academy: features/live, API /api/{orgSlug}/live/{sessionId}, migración aditiva SOFIA Learning y traducciones ES/EN/PT. Hub: pruebas de contrato y documentación OpenSpec/QA; sin nuevos canales IPC, dependencias ni cambios de empaquetado. Implementación en worktrees hermanos de Academy y Hub. No incluye despliegue, SQL remoto, edición de sesiones con actividad o invitaciones vigentes, ni rediseño de audio, video, chat o grabación. La fase 2 agrega el webhook firmado de Video SDK y negocia el estado académico del estudio, conservando el canal IPC existente.

La fase 4 añade en Academy el GET de guía por curso y la reserva privada por
plantilla previa al proveedor. Reutiliza los endpoints existentes de revisión y
programación híbrida. Hub solo recibe documentación OpenSpec/QA en esta fase;
no cambia su código runtime. La creación estándar, la finalización transaccional
y la reprogramación administrativa existentes se conservan.
