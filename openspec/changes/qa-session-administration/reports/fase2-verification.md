# Fase 2 · confirmación del inicio y cierre de Video SDK

Fecha: 10 de diciembre de 2026, CDMX. Estado: implementación local; sin despliegue ni intervención en producción. Cambio `qa-session-administration`, worktrees hermanos de Academy y Hub en la rama del mismo nombre.

## Causa comprobada y solución

En el código inspeccionado, Hub mostraba «Sesión conectada» tras el evento local del SDK. Academy solo consumía meeting.started/ended y webinar.started/ended; no existía consumidor de session.started/session.ended de Video SDK. Emitir una firma de ingreso no registraba live. Este vacío reproduce el desfase observado, pero no se inspeccionó la configuración del proveedor en producción.

Academy agrega un endpoint dedicado HMAC y un registro transaccional privado por instancia del proveedor. La clave del aula, su nombre, cuenta y proveedor deben coincidir con las credenciales guardadas. Los eventos auténticos cambian scheduled a live y cierran la instancia vigente; duplicados y eventos tardíos no reabren estados terminales ni cierran una instancia posterior.

Hub negocia `session_status` por cabecera sin cambiar el cuerpo ni el canal IPC. Realtime invalida la lectura al cambiar live_sessions y el heartbeat existente conserva la recuperación. La UI distingue video conectado, inicio académico pendiente, sesión en vivo y cierre. Grabación/chat no se acreditan con esa confirmación. Los errores de grabación/control ya no inventan un evento connected. El cierre desmonta el estudio y sus medios; las autorizaciones y snapshots tardíos no reabren el aula.

Si el webhook termina la sesión mientras Academy solicita finalizar al proveedor, la API reconcilia el mismo resultado en vez de devolver conflicto falso. Un fallo del proveedor no escribe cierre local inventado.

## Academy · pruebas

Comando desde SofLIA-Learning:

`npm run test --workspace=apps/web -- src/features/live/__tests__ src/features/instructor src/app/api/auth/live src/app/api/instructor src/proxy/__tests__/api-route-auth.test.ts --maxWorkers=2`

**48 archivos, 340/340 pruebas aprobadas**. Incluye:

- Endpoint real con HMAC sintético: firma válida, ausente, alterada, vencida y secreto Meeting diferente; reto firmado y configuración ausente.
- Rechazo de cuenta, nombre, clave de aula, proveedor y organización incorrectos/inactivos; RPC/tabla privados inaccesibles a authenticated.
- Migración aplicada dos veces en PostgreSQL embebido; duplicados, fin antes de inicio, fin de instancia anterior, tiempos inválidos, reutilización inconsistente de instancia y estados terminales.
- Evento firmado → misma sesión live en ficha Academy y snapshot Hub; integridad de preparación, binding y credenciales.
- Emisión del token conserva scheduled; formato antiguo sin session_status y formato negociado con él; no acepta status/rol en el cuerpo.
- Componente real de Academy: Horario en curso · sin iniciar → En vivo → Finalizar sesión → Finalizada.
- Tres regresiones de cierre simultáneo y fallo del proveedor.

ESLint del diff de Academy: sin incidencias. Tipos comparados con HEAD mediante el mismo host de lectura de la fase 1: features 10/10 y app 228/228 diagnósticos; cero diagnósticos nuevos frente a HEAD. Se conservan los JSON phase2-academy-types-* para esta fase; la comparación final posterior a la reconciliación de cierre confirmó features **10/10** y app **228/228**, con **cero diagnósticos nuevos**. [Comparación consolidada](phase2-academy-types-comparison.json). La deuda global no se declara corregida.

## Hub · pruebas

Comando:

`npm run test -- electron/__tests__/learning-studio-access.test.ts electron/__tests__/learning-studio-realtime.test.ts src/__tests__/components/studio-lifecycle.test.tsx src/__tests__/components/StudioCallBridge.test.tsx src/__tests__/hooks/useStudioSession.test.tsx src/__tests__/services/learning-live-catalog.test.ts electron/__tests__/learning-live-catalog.test.ts --maxWorkers=1`

**7 archivos, 66/66 pruebas aprobadas** en la pasada consolidada. La protección adicional de desmontaje al cierre se volvió a probar en **3 archivos, 16/16 pruebas aprobadas** de los componentes/hook afectados sobre el código final. Incluye contrato HTTP, invalidaciones filtradas, SDK real del puente con eventos simulados, lectura/reintento, estado monótono, cierre y respuesta de autorización tardía. Sin proveedor remoto.

Tipos y lint de Hub **aprobados en el estado final**, incluido el desmontaje del estudio; lint incremental revisó 16 archivos sin deuda nueva. Lint de Academy aprobado. Arnés, inventario documental y 166 cambios OpenSpec aprobados. Enlaces válidos en 1169 Markdown del worktree Hub.

`npm run verify:pr` se ejecutó en esta fase y pasó adaptadores, arnés, cadena de suministro e integridad CI, pero se detuvo en la comprobación del ejecutable Electron durante carga paralela. `npm run runtime:stable` pasó al repetirlo aisladamente: Electron 44.9.3. La compuerta completa **no está aprobada**, y no se sustituyó su resultado por el chequeo aislado. Sigue además el bloqueo global ya acreditado en fase 1: falta Python 3.12 para python-tools:test; no se instaló ni se relajó el requisito. La suite global test:coverage no fue alcanzada.

Las pruebas tuvieron un intento sin workers iniciados por timeout durante la carga paralela de tipos; se repitieron en serie y las pasadas aprobadas no registraron errores no manejados.

## Visual

Componente real StudioLifecycleNotice y helper de etiqueta, servidor efímero solo 127.0.0.1, datos sintéticos; Chromium 1280×800 y 390×844. Estados pendiente, confirmado y cerrado sin errores de página ni desbordamientos. Capturas inspeccionadas:

- [Pendiente](fase2-hub-pendiente.png).
- [Confirmada](fase2-hub-confirmada.png).
- [Cerrada móvil](fase2-hub-cerrada-mobile.png).

Harness bajo `.tmp/qa-video-lifecycle` fuera del diff; servidor detenido. No representa conexión real de audio/video, grabación ni chat.

## Revisión adversarial propia

Se intentó refutar autenticidad, aislamiento, idempotencia y monotonicidad con las pruebas negativas anteriores. Hallazgos corregidos: error de grabación podía inventar connected; CAS de cierre devolvía conflicto si el webhook ganaba; snapshots tardíos compartían revisión de contenido y podían revertir el estado; estudio cerrado mantenía previsualizaciones montadas. Se conserva revisión independiente pendiente antes de archivar.

El webhook usa la fecha del evento para el registro de instancia y una ventana de autenticidad de cinco minutos de la petición HMAC. Una notificación reentregada válidamente se deduplica por instancia; los estados terminales nunca se reabren. PGlite serializa consultas: la contención con varias conexiones PostgreSQL reales queda pendiente. No se publican contraseñas, tokens ni cuerpos del proveedor en logs o respuestas.

## Límites operativos y rollback

Aplicar `20261210130000_live_video_lifecycle.sql` de Academy antes del endpoint, además de las migraciones de fase 1. Configurar `ZOOM_VIDEO_WEBHOOK_SECRET_TOKEN` solo en servidor y suscribir session.started/session.ended en la app Video SDK hacia `/api/internal/jobs/zoom-video`. El secreto no se comparte implícitamente con Meeting. Ninguna de esas acciones se ejecutó en producción.

El fin se confirma cuando el anfitrión cierra o salen todos; una desconexión local aislada no cambia el estado. Un aula ended/cancelled no se reabre automáticamente. Una conexión anterior a la configuración necesita un evento auténtico o una nueva conexión autorizada; no se infiere el inicio con SQL.

Rollback de aplicación: retirar el consumidor y volver a versión compatible conservando registro y estados. No borrar historial ni restaurar snapshots completos. Clientes antiguos conservan respuesta exacta; Hub nuevo frente a Academy anterior muestra confirmación pendiente.

Falta QA audiovisual con suscripción real, cuenta instructora, participante sintético y otra organización; comprobar latencia de webhook, cierre real, permisos, grabación y chat por separado. No se afirma cierre del QA de producción. No hubo despliegue, SQL remoto, cambio de secretos ni suscripciones.

Fuentes oficiales verificadas: [eventos de Video SDK](https://developers.zoom.us/docs/api/video-sdk/events/) y [API Video SDK](https://developers.zoom.us/docs/api/video-sdk/). El proveedor distingue session_id de instancia y session_key del aula; no se usan IDs de Meeting para autorizar Video SDK.
