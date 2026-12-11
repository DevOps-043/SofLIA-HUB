## Context

Ver proposal.md y context-pack.md. Academy es propietaria de las sesiones. Hub obtiene catálogo y permisos desde sus APIs autenticadas. No se replica el horario en otra base.

## Goals / Non-Goals

Editar solo los atributos solicitados conservando la identidad del aula. No cambiar permisos del curso ni la ejecución de medios; no transferir reuniones Zoom legadas. No ejecutar operaciones de producción.

Ese objetivo corresponde a la administración de fases 1/2. La fase 4 conecta
la programación existente por plantilla con In Live y coordina su reserva;
no incorpora un tipo nuevo de reunión ni recrea una sesión vinculada.

## Decisions

- DEC-QA-001: un RPC exclusivo service_role valida organización activa, cuenta y membresía administrativa activas bajo bloqueo. No acepta un rol del navegador. Instructor destino: cuenta no bloqueada, membresía activa y habilitación explícita en organization_instructors.
- DEC-QA-002: revisión monotónica en live_sessions mediante trigger para todas las actualizaciones. El RPC bloquea la fila y compara expected_revision; el perdedor recibe 409 y debe recargar. Estado e instructor no se sobreescriben silenciosamente.
- DEC-QA-003: elegibilidad confirmada por usuario: scheduled (también vencido), zoom-video, sin grabaciones/actividad ni invitaciones de calendario. El bloqueo indica el siguiente paso; cancelar invitaciones usa el flujo existente del instructor. No se prometen actualizaciones externas de calendario.
- DEC-QA-004: edición y auditoría antes/después son una transacción. RLS sin escritura pública y lectura administrativa autorizada a través de API. Solo nombres visibles, nunca correos ni credenciales. Historial paginado/limitado.
- DEC-QA-005: se actualiza únicamente instructor_id o starts_at; FK de plantilla, estado de estudio y credenciales no se reescriben. Confirmación humana con valores antes/después. Horario ingresado con zona IANA explícita; rechazar horas ambiguas/inexistentes.
- DEC-QA-006: catálogo comparte starts_at UTC con Hub; la regresión verifica ambos contratos y acceso al estudio con nuevo instructor, pérdida de permisos del anterior e invariantes de preparación.

## Risks / Trade-offs

- Estado scheduled con actividad real → bloquear cuando haya presencia/actividad o grabación registrada. La confirmación real del inicio sigue siendo el siguiente P0 y no se deduce de esta entrega.
- Revocación después de emitir una credencial Video SDK → cada apertura se revalida; tokens ya emitidos no pueden revocarse con este cambio. Probar recuperación completa con el proveedor en QA autorizado.
- Invitaciones en vuelo → la reserva del calendario y la administración deben serializarse con la misma fila de sesión, y comprobar instructor/horario antes de reservar. No se permite edición con reserva existente.
- Worktrees de base limpia → las modificaciones previas del checkout original no se copian ni se atribuyen a esta entrega. Dependencias locales reutilizadas sin instalar paquetes.

## Migration Plan

Migración aditiva en supabase/migrations de Academy, probar reejecución en PostgreSQL local con datos sintéticos. Aplicarla antes del código solo bajo autorización operativa separada. Rollback de aplicación conserva columna de revisión e historial; no eliminar auditoría. Para revertir una edición usar otra edición elegible y auditada con la revisión vigente. No revertir datos con snapshots completos.

## Fase 2 · confirmación académica de Video SDK

Causa confirmada en código local: StudioZoomFrame.onStatus(connected) solo cambia estado de React. El webhook zoom-live procesa meeting/webinar, no session.started/session.ended. Ningún paso Video SDK registra live en Academy. Grabación y Realtime son confirmaciones independientes.

- DEC-QA-007: endpoint dedicado `POST /api/internal/jobs/zoom-video`, HMAC del cuerpo exacto y ventana de cinco minutos, con `ZOOM_VIDEO_WEBHOOK_SECRET_TOKEN` y cuenta `ZOOM_VIDEO_ACCOUNT_ID`. No reutilizar implícitamente el secreto de Meeting. Validar session_key, nombre y proveedor contra las credenciales privadas. No aceptar estado, organización ni actor proporcionados por el escritorio.
- DEC-QA-008: registro transaccional por instancia Video SDK, idempotente. Inicio del proveedor cambia scheduled a live. El fin de la instancia vigente cierra la sesión. Eventos duplicados/tardíos no reabren ended/cancelled y un fin de instancia anterior no cierra una nueva. Conservar todas las referencias y preparación. RPC solo service_role; clientes públicos sin escritura ni acceso al registro privado.
- DEC-QA-009: snapshot.session_status opcional, negociado por `X-Soflia-Studio-Lifecycle: 1`. Lectores antiguos conservan su forma exacta. Main y wrapper validan el dato; invalidaciones de live_sessions reutilizan Realtime y el heartbeat de presencia existente. No crear un canal IPC ni un sondeo permanente adicional.
- DEC-QA-010: Hub muestra video conectado/confirmación pendiente hasta recibir live de Academy; permite actualizar/reintentar la lectura. El inicio no se deduce de token emitido, clic, presencia, chat ni grabación. Al recibir ended/cancelled se desmonta la llamada y se informa cierre sin permitir una reconexión tardía.

La API oficial confirma que `session.started` se emite al ingresar el primer usuario y `session.ended` al cerrar el anfitrión o salir todos. Los eventos incluyen session_id por instancia y session_key del aula: [Zoom Video SDK Webhooks](https://developers.zoom.us/docs/api/video-sdk/events/). No se llama al proveedor real durante desarrollo; se ejercita el mismo endpoint con eventos HMAC sintéticos y PostgreSQL local.

Operación futura: aplicar la migración aditiva y suscribir ambos eventos en la app Video SDK, configurar el secreto dedicado en el servidor y publicar versiones compatibles, solo con autorización separada. Sin suscripción válida la UI permanece explícitamente pendiente. Esta fase no afirma grabación/chat conectados ni acredita un QA audiovisual real.


Revisión de cierre de fase 2: las lecturas del mismo actor/aula conservan la
progresión monótona del estado ante respuestas tardías con la misma revisión de
contenido. El cierre explícito se reconcilia si el webhook ya escribió el mismo
resultado durante la llamada al proveedor. Los fallos del proveedor no escriben
un cierre académico ficticio. La salida de todos los usuarios cierra la instancia
y el aula por el evento auténtico; no se implementa reapertura de estados terminales.

## Fase 4 · guía de programación híbrida

- DEC-QA-011: GET autenticado por curso devuelve solo modalidad, elegibilidad, títulos/duración de plantillas aprobadas y sesiones vinculadas con permisos de navegación. No devuelve preparación privada, assets, correos ni credenciales. La lectura falla cerrada y no programa, activa ni aprueba.
- DEC-QA-012: el formulario general espera el diagnóstico del curso. Un híbrido ofrece enlaces a Talleres híbridos con revisión preseleccionada y ancla de plantilla o a la sesión vinculada si tiene autoridad. No envía una programación estándar del curso híbrido.
- DEC-QA-013: tabla privada de reservas con clave única autoría/plantilla y requestId único. Un RPC de servicio valida actor, organización, curso activo de su autoría, aprobación vigente y plantilla antes de reservar, bloqueando la autoría. La reserva precede a copia de assets y Video SDK. Otro requestId no puede competir por la misma plantilla; la misma reserva conserva publicación, actor y horario.
- DEC-QA-014: se preserva el vínculo existente aunque cambie la revisión, la hora o el requestId. Si el vínculo ya existe, se consulta y no se invoca al proveedor ni se reimporta preparación. Un intento pendiente/fallido se muestra para retomar con las mismas guardas; uno incierto no habilita una reserva nueva ni se reasigna automáticamente al cambiar instructor.
- DEC-QA-015: migración aditiva SOFIA en el repositorio propietario Academy. RLS sin políticas de cliente, tabla solo lectura para servicio y mutación mediante RPC; grants explícitos y transacción de DDL. Sin backfill: vínculos existentes se consultan antes de insertar reservas. Rollback de aplicación conserva reservas/vínculos; no borrar para reintentar estados inciertos. Aplicación y despliegue solo con autorización separada.

Alternativas: enlazar genéricamente a Talleres híbridos no resuelve qué revisión/sesión corresponde; impedir duplicados solo al finalizar deja efectos remotos concurrentes; crear otra sesión para reprogramar rompe el ID y su preparación. Se reutiliza el flujo existente y se añade únicamente la coordinación anterior al efecto.

## Fase 5 · apertura y autenticación Academy → Hub

Causa confirmada: Academy emite `soflia://learning-session`, reconocido por el
parser de la aplicación. El navegador integrado aplica su regla HTTP(S) antes
de derivar ese destino y presenta «El protocolo no está permitido». La referencia
ya sobrevive al login en el hook, pero la pantalla no explica qué retomará y el
descarte local no retira la copia pendiente de main.

- DEC-QA-016: reconocer únicamente el comando de aula estricto desde el origen
  configurado de Academy, sin credenciales incrustadas, desde el marco principal
  vigente. La navegación se cancela en Chromium y emite una referencia interna al
  mismo router usado por el protocolo del SO. No usar shell.openExternal para
  volver a abrir Hub ni ampliar la política general de navegación. Redirecciones,
  subframes y otros comandos/esquemas permanecen bloqueados. Aperturas de ventana
  requieren además referrer nativo del origen confiable; no heredar about:blank.
- DEC-QA-017: impedir derivación durante cambio/cierre de perfil, control del
  agente y bloqueo local/empresarial del origen. No enviar URL ni credenciales por
  el evento. Recibir una referencia no autentica, autoriza ni conecta medios.
- DEC-QA-018: conservar la referencia durante login manual o SSO, manteniendo
  state/PKCE actuales y autorización de cada snapshot en Academy. La pantalla de
  acceso informa organización y continuidad, sin revelar datos privados del aula.
  Descartar retira solo la referencia coincidente en main, sin borrar una nueva
  solicitud distinta recibida mientras se resuelve el IPC.
- DEC-QA-019: Academy conserva un enlace nativo explícito y una guía accesible
  para abrir Hub, entrar con la misma cuenta y buscar la sesión en su agenda.
  No inferir éxito mediante un temporizador ni añadir credenciales a la URL.

Pruebas: reproducción del bloqueo antes del arreglo; navegación/ventana válidas,
origen/subframe/redirect/destino inválidos, revocación de perfil, login demorado,
cancelación, StrictMode, solicitud nueva frente a lectura tardía y permisos
denegados del aula. Datos y transportes sintéticos; no cuentas, Zoom ni producción.

## Fase 6 · preparación automática de una sesión nueva

La creación automática ya arma el manifiesto y finaliza sesión, assets y estudio
en una transacción. El finalizador solo comprueba revisión/identidad, permitiendo
un estado sin preparación. Falta un acuse visible y persistido; no se atribuye
un fallo de copia de producción sin observarlo.

- DEC-QA-020: un trigger de inserción del estudio de una plantilla híbrida valida
  preparación, escenas, materiales, quizzes y prácticas contra el paquete aprobado
  y sus rutas privadas. Un desacuerdo revierte sesión, credenciales, vínculo y
  acuse. Los reintentos usan la reserva existente; no reimportan ni sobrescriben.
- DEC-QA-021: guardar fecha del primer depósito y revisiones de publicación y
  preparación en el vínculo, dentro de la misma transacción. Sin backfill de
  horas históricas ni cambios de estado posteriores. Migración reentrante de SOFIA
  en Academy, compatible con el escritor existente; no ejecutarla remotamente.
- DEC-QA-022: Academy y Hub muestran un resumen autorizado, no contenido privado
  ni credenciales. Distinguir disponible, ausente, modificada e imposible de
  comprobar. Datos históricos sin acuse no reciben una hora inventada. La lectura
  no escribe. Participantes no reciben el acuse ni notas/preparación privada.
- DEC-QA-023: snapshot ampliado solo con cabecera nueva de acuse; preservar la
  forma estricta para Hub antiguo. Hub antiguo conserva el plan existente; Hub
  nuevo con Academy anterior no afirma un acuse que no recibió.

Verificación: cadena local de programación a persistencia SQL sintética y lectura
autorizada del aula, assets fallidos, estado incompleto, respuesta perdida,
unicidad, modificación posterior y roles/tenant. No proveedor real ni sesiones QA
de producción. La migración debe preceder al código en un despliegue futuro.

## Fase 7 · privacidad y aislamiento

Comprobar rutas reales con Auth simulado y PostgreSQL efímero: instructor, participante asignado, no asignado y organización ajena. Proyección del dominio antes de firmar assets y negociación posterior; ningún permiso procede de cabeceras o controles ocultos. Los documentos ya distinguen secciones y publicación explícita. Material añadido al grupo es público; una subida staged no lo es. Verificar quizzes inactivos y respuestas tardías en Hub, y cambios durante firma/lectura. Mantener pendientes los perfiles QA reales, instalación, nueva plantilla, webhook y P2. No migración remota ni despliegue.


DEC-QA-024: el snapshot de participante incluye solo el quiz activo sin clave.
Los tipos exclusivos del instructor son rechazados como documentos publicados
en el contrato. Los documentos requieren publicación expresa de secciones públicas;
añadir archivos al material del grupo ya los publica, mientras que staged no se
proyecta. Preparación, hash y acuse permanecen privados.

DEC-QA-025: tras firmar URLs se reconstruye autorización y se releen revisión y
bloqueo del estado. Un cambio de publicación produce 409 para recuperar la vista;
acceso revocado produce 403. Academy revalida al terminar la consulta del acuse.
Hub ordena respuestas independientemente de la revisión, borra snapshot/caché
tras denegación y vincula el render a organización/aula. Un cambio de rol se aplica
aunque comparta revisión; la clave existente de actor/rol desmonta medios y grants.

Límite: URLs previamente autorizadas duran hasta 900 s. Retirar contenido impide
emitirlo en siguientes snapshots, pero no revoca descargas ni URLs vigentes. No se
promete revocación instantánea sin lectura/invalidación; cada operación revalida.

## Fase 8 · recuperación de lecturas y medios

DEC-QA-026: mostrar el origen del título antes de programar, manteniendo el contrato
que utiliza el título aprobado y solo pide un título de aula para plantillas largas.
No inferir qué valor recibió la sesión histórica ni modificarla.
DEC-QA-027: el reintento de lista/detalle solo revalida su GET. Sin reintentos
automáticos nuevos de mutaciones. Mensajes de red/JSON ilegible son comprensibles;
se conservan errores de dominio del servidor. SWR mantiene sus claves por tenant/revisión.
DEC-QA-028: proveedor e identificador forman la identidad de la fuente de vídeo.
La verificación usa MP4 generado localmente y embebidos simulados; no acredita
acceso a Storage o disponibilidad de YouTube/Vimeo reales.
