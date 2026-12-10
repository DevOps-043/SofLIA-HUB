# Fase 4 · programación híbrida guiada en Academy

Fecha: 10 de diciembre de 2026, CDMX. Cambio `qa-session-administration`, rama y
worktrees hermanos de las fases 1/2. Academy base `6cb292ee0`, Hub base `24d44ef7`.
No se copiaron los cambios ajenos del checkout principal de Academy. No hubo
commits, push, despliegue, SQL remoto, llamadas reales al proveedor, invitaciones
ni modificaciones de `.env` o credenciales.

## Diagnóstico y contratos

El formulario general permitía seleccionar un híbrido pero enviaba su creación
a la ruta estándar; `scheduleSession` lo rechazaba con «Selecciona una plantilla
aprobada en Talleres híbridos». Existían revisión/aprobación/activación, el flujo
específico en `/{orgSlug}/instructor/hybrid` y unicidad final por autoría/plantilla.
Faltaban el diagnóstico previo, la navegación al destino exacto y la reserva de
plantilla antes del proveedor: dos requestId podían crear configuraciones remotas
antes de competir por el vínculo final.

Se agrega consulta de solo lectura por curso, guía en In Live, selección de
revisión por URL y ancla de plantilla. La sesión vinculada conserva ID, estado,
preparación, credenciales y vínculo incluso tras cambiar revisión, fecha o
requestId. Mensajes y navegación se ajustan a instructor/administrador; otro
instructor requiere intervención administrativa, sin abrir un aula ajena.

La migración `20261210140000_hybrid_scheduling_guidance.sql` crea una reserva
única por autoría/plantilla. El servidor valida todos los datos de programación
antes de reservar y reserva antes de assets/proveedor. El programador existente
coordina el requestId y descarta pending/uncertain; una respuesta confirmada se
reconcilia antes de repetir. Una nueva lectura recupera requestId y el instante
original, sin truncar segundos/fracciones al volver a enviar.

## Verificación ejecutada

| Comando o comprobación | Resultado |
|---|---|
| Regresión focalizada SQL/servicio/API/UI | 40/40 en la primera pasada focalizada aprobada. Tras ampliar mensajes, reserva vencida y diagnóstico de acceso, se repitieron los siete archivos afectados: **53/53 aprobadas**, incluidas programación estándar y workspace existentes. |
| Suite ampliada Academy | **55 archivos, 401/401 aprobadas**. Tras la última aclaración de estado de acceso, la pasada dirigida de siete archivos confirmó 53/53; no se presenta como una segunda ejecución de toda la suite. |
| Tipos `features` con 4 GiB | 10 diagnósticos, mismo inventario por archivo/código y multiplicidad que fase 2. Ninguno de esta fase. El comando normal agotó su heap de 2 GiB (código 134); no se omiten fuentes ni controles. |
| Tipos `app` con 4 GiB | 228 diagnósticos, mismo inventario que fase 2; sin diagnósticos nuevos. No se declara aprobada la comprobación global. |
| ESLint de archivos de fase 4 | 15 archivos, cero incidencias actuales y cero nuevas. El preset `@typescript-eslint/recommended` del proyecto no se resuelve; se ejecutaron las reglas declaradas y el preset recomendado de TypeScript con su nombre resuelto `plugin:@typescript-eslint/recommended` en configuración temporal, sin modificar la configuración ni relajar reglas. No acredita lint global. |
| QA visual local | Componentes reales, API simulada, solo loopback: 1280×900 y 390×844, sin desbordamiento/errores de página. Plantilla, sesión vinculada, consulta fallida y una programación específica (1 POST; 0 estándar). Capturas inspeccionadas. |
| `npm run verify:pr` de Hub | Ejecutado: pasó adaptadores, arnés, suministro e integridad CI; se detuvo en `runtime:stable` al comprobar el ejecutable Electron, igual que la fase 2. `npm run runtime:stable` pasó al repetirlo aisladamente (Electron 44.9.3). La compuerta completa no se repitió ni se declara aprobada: no alcanzó cobertura/Python. El requisito global de Python 3.12 faltante ya estaba documentado en fase 1 y no se cambió ni se alcanzó en esta fase. |
| Hub · arnés/documentación/OpenSpec/lint | Arnés aprobado; **1173 Markdown** con enlaces válidos en el cierre (1163 en el checkout original); documentación de sistema válida (28 documentos, 150 IDs); 166 cambios/especificaciones OpenSpec aprobados y validación estricta del cambio aprobado; lint incremental de 16 archivos sin deuda nueva. |

Comando ampliado de Academy:

`npm run test --workspace=apps/web -- src/features/live/__tests__ src/features/instructor src/app/api/auth/live src/app/api/instructor src/proxy/__tests__/api-route-auth.test.ts src/lib/course-import/__tests__ --maxWorkers=2`

Tipos: `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit -p apps/web/tsconfig.typecheck.features.json`, y el mismo comando con `tsconfig.typecheck.app.json`. Comparación:
[features](phase4-academy-types-features-current.json),
[app](phase4-academy-types-app-current.json) y
[método/resultados](phase4-academy-types-comparison.json). La comparación no exige
igualdad literal del mensaje CLI truncado con el diagnóstico completo previo;
mantiene archivo/código y multiplicidad. Los archivos con deuda no se modificaron.
Se repitieron ambos comandos de tipos después del último ajuste; códigos reales
`features=2 app=2`, inventarios sin incremento. [Lint comparado](phase4-academy-lint-comparison.json).

Logs locales en Academy `.tmp/qa-scheduling/`; harness de visual, comparación y
lint en Hub original `.tmp/qa-hybrid-scheduling/`, fuera del diff. El sincronizador
de archivos verifica hashes anteriores para preservar cambios concurrentes.
Hub registra el intento de compuerta en `.tmp/qa-phase4-gate.log`.

## Casos negativos y conservación

- Guía/reserva con tenant, actor, membresía o habilitación ajenos: denegada.
  Clientes anon/authenticated sin acceso RPC/tabla; servicio sin escritura directa.
- Borradores/sin aprobación, falta de activación, módulo deshabilitado y falla de
  lectura: no ofrecen creación estándar como alternativa.
- Reserva existente: otro requestId, horario, actor o revisión no la sustituyen.
  Un estado incierto no crea configuración remota; fecha vencida pide conciliación.
- Doble envío: guardia inmediata del formulario y unicidad de reserva. Prueba de
  dos solicitudes distintas: solo una reserva. PGlite serializa; no acredita
  contención de conexiones PostgreSQL independientes.
- Vínculo previo/resultado perdido: servidor devuelve mismo ID antes de efectos.
  SQL compara snapshots de sesión, credenciales y preparación antes/después,
  incluidos estado terminal y horario vencido; ninguna sobrescritura.
- Cambio rápido de curso: respuesta tardía no sustituye la guía vigente. La URL
  de revisión no concede acceso: la API vuelve a autorizar.
- El GET no devuelve notas privadas, preparación, assets ni secretos. El actor y
  la organización vienen del contexto autenticado, nunca de query params.

## Revisión adversarial y límites

Revisión propia terminada, **no independiente**. Se revisaron diff y escenarios
para intentar refutar ausencia de duplicados, separación de curso/sesión,
aislamiento, errores parciales y conservación. Hallazgos relacionados corregidos:

- Unicidad final tardía: reserva previa a assets/proveedor con autoridad en SQL.
- Reservas perdidas al recargar: recuperar identidad y el instante exacto; no
  reconstruirlo desde el datetime-local que puede mostrar solo minutos.
- Vínculo confirmado por una lectura y todavía ausente en otra: el workspace
  consulta ambos snapshots antes de ofrecer el formulario.
- Acceso todavía desconocido o fuera de las 50 filas de historial: no inventar
  que pertenece a otro instructor; indicar actualización/historial y no programar.
- Reserva vencida/ajena o revisión diferente: explicación de conciliación, sin
  nueva solicitud. Sesión terminal: explicar otra plantilla aprobada.
- Datos de programación inválidos: validar antes de reservar, además del control
  SQL. Guía malformada, de otro curso o indisponible: falla cerrada.

Se comprobó que no hay efectos del proveedor antes de reservar ni en la ruta de
vínculo existente, tampoco al rechazar solicitudes pending/uncertain. El DDL no
reescribe sesiones/vínculos. Funciones con search_path vacío y grants mínimos;
RLS sin políticas públicas. No hay secretos, nuevas dependencias ni nuevos IPC.
El diff conserva las fases previas y el checkout principal ajeno. No quedan
hallazgos relacionados abiertos en esta revisión; la revisión independiente y
el QA real siguen pendientes antes del archivo/cierre de producción.

Cierre: `git diff --check` aprobado en Academy y Hub; enlaces nuevos de Academy
y unicidad de la versión de migración comprobados. Los tres informes del directorio
original solicitado coinciden por SHA-256 con sus copias del worktree. OpenSpec
registra 22/24 tareas: las seis de fase 4 completas; siguen sin marcar la revisión
independiente y el QA real autorizado de fases 1/2. No se archivó el cambio.

Las primeras pruebas encontraron tres datos inválidos de las nuevas fixtures:
curso híbrido creado como activo sin activación explícita, contraseña sintética
superior al máximo y comparación textual de dos representaciones del mismo
instante. Se corrigieron los datos y se comparó UTC, sin relajar constraints ni
aserciones de conservación. El harness visual usó finalmente el selector del
control de curso; el localizador por etiqueta implícita no coincidía en Chromium,
aunque el componente renderizaba sin errores. No fue un fallo de programación.

La reserva es duradera: no se borra ni caduca automáticamente para poder eludir
un resultado incierto. Una reserva de otra autoría, revisión o fecha vencida
necesita conciliación autorizada. No se agregó una herramienta destructiva de
limpieza ni se modificó la política de reprogramación elegible de fase 1.

La nueva coordinación protege el programador de esta versión; no se afirma que
código antiguo que desconoce la reserva tenga esa garantía. Un futuro rollout
debe pausar/drenar solicitudes antiguas antes de activar el nuevo servidor y UI.
Una vuelta al servidor antiguo exige mantener la programación deshabilitada
hasta conciliar reservas pendientes/inciertas. Conservar los registros.

Falta validar Next/PostgREST integrados, Video SDK real, varias conexiones de
PostgreSQL, la plantilla del taller real y la carga automática de su preparación
en Hub con cuentas QA. El envío/revisión nueva en Architect y los P1 de
apertura/autenticación, preparación y privacidad siguen abiertos en producción.

Capturas sintéticas:

- [Plantilla aprobada · escritorio](fase4-plantilla-desktop.png).
- [Plantilla aprobada · móvil](fase4-plantilla-mobile.png).
- [Misma sesión vinculada](fase4-sesion-vinculada.png).
- [Consulta fallida sin creación alternativa](fase4-consulta-fallida.png).
