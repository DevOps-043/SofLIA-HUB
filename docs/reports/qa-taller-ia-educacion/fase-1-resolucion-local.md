# Primera fase de resolución · QA de IA en la educación

Estado: implementación local en worktrees aislados; producción no modificada. Fecha: 10 de diciembre de 2026, CDMX.

## Resultado y causa confirmada

Academy comprueba `courses.instructor_id` para programar y
`live_sessions.instructor_id` para abrir/gestionar una sesión. La transferencia
del curso no modifica las sesiones anteriores. El PATCH existente solo permitía
finalizar o cancelar; no había una edición administrativa del instructor/horario.
Hub consulta la agenda y la autorización de Academy y no mantiene otra copia del
horario.

Operaciones conservadas: asignación del curso, alta/revocación de instructores,
programación desde plantilla aprobada, catálogo paginado, apertura autenticada,
preparación del estudio, cierre/cancelación y entrega de calendario. Se añaden
consulta limitada de asignaciones, lectura administrativa e historial, reasignación
y reprogramación con confirmación y conflicto de versión. La reserva de calendario
se serializa con la edición. Se permite cancelar una invitación de una sesión
programada sin cancelar el aula.

## Alcance confirmado

Solo `scheduled` de Video SDK, incluidas vencidas, sin actividad registrada ni
invitaciones/reservas vigentes. Decisión confirmada por el usuario durante esta
implementación. El instructor destino debe estar activo, no bloqueado y habilitado
en la misma organización. La escritura cambia solo instructor o inicio; conserva
ID, duración, plantilla, preparación y video. Auditoría y edición son atómicas.

## Entrega recuperable

Rama `codex/qa-session-administration` en ambos repositorios:

- Academy: `C:/Users/Lordg/.codex/worktrees/qa-session-administration/SofLIA-Learning`, base `6cb292ee0`.
- Hub: `C:/Users/Lordg/.codex/worktrees/qa-session-administration/SofLIA-HUB`, base `24d44ef7`.
- [Propuesta](../../../openspec/changes/qa-session-administration/proposal.md),
  [diseño](../../../openspec/changes/qa-session-administration/design.md) y
  [tareas](../../../openspec/changes/qa-session-administration/tasks.md).
- [Revisión adversarial local](../../../openspec/changes/qa-session-administration/reports/adversarial-review.md).

Los checkouts originales tenían cambios previos, incluidos acceso de instructor,
publicaciones híbridas y ciclo de vida de usuarios en Academy. Se preservaron.
Antes de integrar hay que reconciliar los archivos compartidos con ese trabajo;
no se hicieron commits, push ni PR.

## Cobertura trazada a la matriz

| ID local | Caso de la matriz de producción | Evidencia local | Estado y evidencia faltante |
|---|---|---|---|
| QA-F1-01 | Confirmación de la asignación mediante consulta de solo lectura | Catálogo y ficha muestran dos instructores; endpoint de diagnóstico permite al autor del curso conocer los nombres sin abrir el aula ajena. | Cubierto sintéticamente. Falta observarlo en Academy con cuentas QA reales. |
| QA-F1-02 | Precondiciones para reasignar la sesión histórica | PostgreSQL embebido ejecuta migraciones dos veces; prueba estado, proveedor, actividad, calendario y destino activo/habilitado. | Cubierto localmente. Falta aplicar las migraciones bajo autorización operativa. |
| QA-F1-03 | Acceso después de reasignar la sesión | APIs reales de administración, catálogo y estudio con Auth simulado: nuevo instructor ve preparación y recibe firma Video SDK del mismo ID; anterior denegado, salvo derechos legítimos de alumno/administrador. | Cubierto a nivel de API/contrato. Falta conexión audiovisual real y revocación de un cliente ya conectado. |
| QA-F1-04 | Reprogramación y reanudación del QA | Sesión vencida vuelve a Próximas; API web y API de Hub devuelven el mismo instante, duración e ID. CDMX 08:43 equivale a 14:43Z en el caso sintético. | Cubierto localmente. Falta observación simultánea en aplicaciones completas. |
| QA-F1-05 | Conservación de plantilla, preparación y Video SDK | Igualdad del binding de plantilla, JSON completo de estudio y credenciales antes/después. Nueva firma mantiene nombre/clave de aula y rol del nuevo instructor. | Cubierto sintéticamente; no se llamó a Zoom real. |
| QA-F1-06 | Privacidad y aislamiento entre organizaciones | Roles sin administración, organización ajena/inactiva, miembro suspendido, cuenta bloqueada y destino no habilitado son rechazados. Alumno no asignado no recibe diagnóstico ni estudio. | Cubierto en API/SQL. Sigue pendiente participante QA y Empresa Demo reales del QA de producción. |
| QA-F1-07 | Conflicto y trazabilidad | Misma versión deja un ganador, conflicto 409 y una auditoría; fallo de auditoría revierte edición; clientes públicos sin RPC/historial. | Cubierto localmente. PGlite serializa: falta medir contención con conexiones PostgreSQL independientes. |
| QA-F1-08 | Invitaciones al reprogramar | Reserva pendiente bloquea edición; envío obsoleto no reserva; cancelación mediante endpoint con proveedor simulado conserva estado scheduled y permite editar. | Cubierto sin servicios externos. Faltan Google/Microsoft reales; reserva remota sin ID requiere recuperación autorizada. |
| QA-F1-09 | Apertura del estudio de Hub | Contratos de agenda/estudio, consumidor main y tarjeta real de Hub reflejan el mismo ID, horario e instructor tras refrescar; «Preparar aula» selecciona el mismo ID y la preparación queda reservada al instructor. | Cubierto por regresión. Falta deep link/SSO y «Preparar aula» en escritorio completo con cuentas QA reales. |

## Validación ejecutada

La evidencia de comandos y sus resultados finales se registra en
[verificación](../../../openspec/changes/qa-session-administration/reports/verification.md).
Capturas del componente real en un harness sintético local:
[confirmación en escritorio](../../../openspec/changes/qa-session-administration/reports/academy-confirmacion-desktop.png)
y [reprogramación móvil](../../../openspec/changes/qa-session-administration/reports/academy-reprogramacion-mobile.png).
No representan una prueba completa autenticada de Academy.

## Bloqueos y siguiente P0

El siguiente P0 sigue siendo «Sesión conectada» en Hub frente a «Horario en curso ·
sin iniciar» en Academy. Esta fase no marca live, no modifica la confirmación de
inicio y no acredita grabación/chat. Requiere observar confirmación del proveedor,
reintento, falla tardía y cierre con el mismo ID.

Continúan abiertos los reintentos/publicación en Architect, programación desde
plantilla nueva, SSO/deep link, QA con participantes, reproducción de videos y
privacidad real entre organizaciones. No se mezclaron con esta implementación.

El cambio no está archivado. La revisión independiente y el QA audiovisual real
requieren seguimiento. Un despliegue o intervención en producción necesita una
autorización aparte; no se aplicaron estas migraciones ni datos en producción.


### Continuación

El P0 de estado en vivo se implementó en la [fase 2 local](fase-2-inicio-en-vivo.md).
La sección anterior conserva el estado al cerrar la fase 1; la validación audiovisual
real sigue pendiente y no se declara resuelta en producción.
