# Contexto del cambio

## Contexto original · fase 1

- Objetivo: sustituir el SQL manual del QA por administración de la misma sesión.
- Actor: propietario/administrador con membresía activa de la organización; instructor asignado y alumno reciben información según permisos.
- Alcance: asignación visible, reasignación y reprogramación de sesiones scheduled de Video SDK sin actividad ni invitaciones vigentes; incluye horario vencido.
- No objetivos: modificar el instructor del curso en cascada, ciclo audiovisual en vivo, nuevas sesiones, Zoom Meeting/Webinar legado, despliegue o SQL remoto.
- Restricciones: conservar ID, curso, duración, plantilla, preparación, credenciales y configuración audiovisual. Datos sintéticos locales.
- Contratos: API web de Academy, RPC transaccional exclusivo service_role, revisión monotónica y auditoría por organización; Hub conserva su API de catálogo y estudio.
- Riesgo y HITL: permisos, concurrencia y revocación. Confirmación explícita en formulario. Producción requiere autorización aparte.
- Criterios: denegación por organización/rol/estado, instructor destino activo y habilitado, CAS con 409, auditoría atómica, nuevo instructor autorizado y anterior revocado salvo otros permisos, horario UTC idéntico en Academy/Hub.
- Hechos: scheduleSession verifica courses.instructor_id; liveSession verifica live_sessions.instructor_id. PATCH actual solo cierra/cancela. Hub lee starts_at de live_catalog. No hay edición administrativa equivalente.
- Decisión confirmada por usuario: bloquear actividad e invitaciones vigentes en esta fase. Cancelar previamente invitaciones desde el flujo existente; no enviar mensajes externos durante desarrollo.
- Incertidumbres: inicio audiovisual efectivo y estado live desfasado son el siguiente P0; pruebas reales multiplataforma pendientes de entorno autorizado.


## Continuación autorizada: fase 2

Objetivo: corregir el inicio/fin académico de Video SDK y sus estados visibles.
La causa confirmada en código es la ausencia de un consumidor de eventos Video SDK.
Se agrega HMAC dedicado y registro de instancias, se negocia estado en el snapshot
y se separan video, inicio académico, grabación y chat. No se despliega ni se cambia
configuración real. Las pruebas usan eventos firmados sintéticos. El QA real y la
configuración/suscripción del webhook siguen sujetos a autorización operativa.

## Continuación autorizada: fase 4 · programación híbrida

- Actor: instructor activo y habilitado del curso en su organización; administrador recibe guía acorde con su autoridad.
- Objetivo: resolver el P1 «Programar sesión» que ofrece un curso híbrido y solo rechaza al enviar el formulario general.
- Existente: formulario estándar; Talleres híbridos en `/{orgSlug}/instructor/hybrid`; revisión/aprobación/activación; programador de plantilla con requestId; unicidad final por autoría/plantilla y compensación del proveedor.
- Faltante: diagnóstico previo por curso, enlace directo a revisión/plantilla y consulta de sesión vinculada. La unicidad final ocurre después de crear la configuración del proveedor, dejando una carrera entre distintos requestId.
- Alcance: guía de solo lectura aislada por organización, UI de selección y estados recuperables; reserva transaccional por plantilla antes de assets/proveedor; mismo requestId/horario para consultar o reintentar. Conservar sesión, plantilla y preparación históricas.
- No objetivos: aprobar/activar automáticamente, duplicar/reprogramar una sesión vinculada, repetir plantillas por cambiar revisión, enviar invitaciones, desplegar o ejecutar SQL remoto. La fase 3 de Architect vive en su cambio independiente.
- Criterios: curso normal conserva su flujo; híbrido nunca envía el formulario genérico; plantilla aprobada/activa sin vínculo permite el flujo específico; vinculada lleva al mismo ID con mensajes por permiso; revisión pendiente/inactiva explica siguiente paso; solicitudes diferentes no crean dos configuraciones remotas; respuesta perdida consulta vínculo antes de repetir; denegación por actor/tenant y datos malformados.
- Riesgos: estado incierto exige reconciliación, no reserva nueva. PGlite y transporte sintético no prueban proveedor ni contención PostgreSQL independiente.

## Continuación autorizada: fase 5 · apertura y autenticación

Alcance: enlaces de aula desde Academy en navegador integrado/externo, continuidad
de la misma referencia al autenticar y guía de recuperación. No cambiar permisos,
sesión académica, SDK audiovisual, state/PKCE, configuración ni datos de producción.
Main acepta la derivación solo desde su origen Academy configurado y un documento
principal vigente; el servidor conserva la autoridad. El usuario reiteró no
desplegar. Bases locales: Hub 84c2b82a y Academy 5df5e5863, worktrees existentes.

## Continuación autorizada: fase 6 · preparación automática

Se conserva la rama local `codex/qa-academy-hub-opening`, incluidos los ajustes
anteriores sin commit. Academy es propietaria de plantilla, creación y estado.
La transformación automática existe; el test rojo SQL confirmó que antes se
aceptaba una creación con `engine_preparation` ausente. Hub consume el snapshot
autorizado; no debe generar otra importación ni cambiar su preparación local.
Se agrega trigger de integridad inicial y acuse persistido sin backfill, estado
privado por sesión en Academy y negociación `X-Soflia-Studio-Preparation-Receipt`
para Hub. No nuevos canales IPC. Pruebas PGlite y transporte/archivos sintéticos,
incluidos reintentos, correcciones posteriores, fallo de copia y aislamiento.
Despliegue, SQL remoto, proveedor real y sesión histórica quedan fuera del alcance.

## Continuación autorizada: fase 7 · privacidad y aislamiento

Retomados ambos worktrees y las fases 5/6 sin commit. Se reproducen quizzes
inactivos en el payload, snapshot obsoleto tras bloqueo/retiro durante Storage,
acuse de Academy tras degradación y restauración tardía de permisos en Hub.
No se confirmó fuga previa de notas, guía ni respuestas correctas: ya estaban
excluidas. Datos sintéticos, rutas reales y SQL PGlite; Auth/Storage simulados.
La migración 20261211120000 sigue sin aplicar. Webhook Zoom no intervenido.

## Continuación autorizada: fase 8 · P2 según la matriz

Privacidad completada localmente (fase 7), con QA real aún pendiente. Siguiente
trabajo local: recuperación de Failed to fetch, origen del título y reproducción
sintética MP4/YouTube/Vimeo. No se recrea la sesión histórica ni se publica desde
Architect. Los IDs del plan y los archivos/asignaciones reales se conservan.
