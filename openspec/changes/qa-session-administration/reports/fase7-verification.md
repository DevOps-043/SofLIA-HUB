# Fase 7 · evidencia local de privacidad y aislamiento

Fecha: 2026-12-11, CDMX. Rama de ambos worktrees: codex/qa-academy-hub-opening.
Bases conservadas: Hub 84c2b82a y Academy 5df5e5863. Se preservaron los cambios
sin commit de fases 5/6. No hay commit, push, despliegue, SQL remoto, publicación
de instalador, cambios de datos productivos ni intervención en Zoom.

## Reproducción y corrección

- engine-documents: el participante recibía dos quizzes sin publicar; se esperaba
  un banco vacío. Corregido en projectStudioState: solo activo, sin correct.
- privacy-isolation: durante firma de Storage, bloqueo/retiro devolvían 200 en
  vez de 403/409. Ahora se releen estado y acceso antes de entregar el snapshot.
- La ruta de ficha Academy devolvía acuse con 200 después de perder el rol
  durante su consulta. Ahora reautoriza antes de devolver el payload.
- useStudioSession: tres casos rojos restauraban can_manage tras access_denied,
  not_ready y degradación. Se ordenan solicitudes además de revisión. Una prueba
  adicional demostró que una denegación de una solicitud anterior podía ignorarse
  tras otra respuesta exitosa: denegación/degradación ahora invalidan todas las
  solicitudes ya iniciadas. Un cambio de organización/aula oculta el snapshot
  anterior desde el render sin introducir setState síncrono en efectos.
- El contrato compartido rechaza preparación/acuse de participante, claves,
  quizzes inactivos, respuestas/entregas ajenas y tipos privados publicados.
  Se conserva la exclusión de engine_payload_hash. No se cambian canales IPC.

No se confirmó defecto nuevo en filtro de agenda/tenant ni fuga de notas,
guía o claves correctas. Se conserva ese comportamiento con evidencia negativa.

## Resultados ejecutados

- Academy: **53/53 en ocho archivos**, rutas HTTP reales y SQL PGlite con dos
  organizaciones/cursos/aulas, instructor, participante asignado y tenant ajeno.
  Antes/publicación/retiro, quiz activo, lectura sin acuse, asignación/membresía/
  rol revocados, bloqueo y retiro durante firma, cuenta bloqueada y tenant inactivo.
- PostgreSQL embebido: **12/12 en dos suites adicionales**, migraciones ejecutadas dos veces, denegación de lectura/escritura/RPC pública, revocación e invalidaciones sin contenido privado.
- Hub: **108/108 en ocho archivos**, main HTTP, contrato, hook, agenda y UI.
  Incluye el último ajuste conservador ante denegación fuera de orden.
- Hub: npm run typecheck aprobado en la pasada posterior al arreglo del tipo de
  fixture. Lint incremental aprobado (33 fuentes, sin deuda nueva); la pasada
  final de tipos/lint se registra en el cierre de este reporte.
- Academy: TypeScript API sobre tsconfig.typecheck.features.json, heap 6144 MB:
  **diez diagnósticos idénticos** al baseline guardado (file/code/message); ninguno
  en los archivos corregidos. No se declara typecheck global aprobado.
  Lint comparativo de 24 fuentes: cero incidencias nuevas. El runner resuelve el
  preset mal nombrado con las mismas reglas; no modifica configuración/baseline.
- QA visual local aprobado: dos contextos Chromium aislados, componentes reales,
  dominio real de Academy para proyectar las audiencias, tráfico solo loopback.
  Documento ausente, publicado y retirado; snapshot participante sin marcador
  reservado; viewport 390 px sin desbordamiento. Se inspeccionó la captura móvil.
  Los intentos iniciales del harness esperaban contenido dentro de details cerrado;
  se corrigió la interacción del harness, sin cambiar UI ni debilitar aserciones.
- npm run verify:pr: **parcial** por falta de Python 3.12.x. Pasaron adaptadores,
  arnés, supply chain, CI, Electron estable, documentación, seed, **174 specs** y
  **71 pruebas de tooling**. No llegó a cobertura global ni build. El gate no se
  alteró. Enlaces/arnés/OpenSpec se vuelven a comprobar tras actualizar documentos.

## Comandos

Academy, desde su raíz:

~~~powershell
npm run test --workspace=apps/web -- src/features/live/__tests__/privacy-isolation.test.ts src/features/live/__tests__/engine-documents.test.ts src/features/live/__tests__/studio-boundaries.test.ts src/features/live/__tests__/studio-participation-route.test.ts src/features/live/__tests__/session-administration-integration.test.ts src/features/live/__tests__/preparation-delivery-server.test.ts src/features/live/__tests__/studio-tutor.test.ts src/features/live/__tests__/engine-conduction.test.ts --maxWorkers=1 --pool=threads
npm run test --workspace=apps/web -- src/features/live/__tests__/studio-migration.test.ts src/features/live/__tests__/studio-participation-migration.test.ts --maxWorkers=1 --pool=threads
~~~

Hub, desde su raíz:

~~~powershell
npm run test -- src/__tests__/hooks/useStudioSession.test.tsx electron/__tests__/learning-studio-access.test.ts src/__tests__/services/live-studio-domain.test.ts src/__tests__/components/StudioDocuments.test.tsx src/__tests__/components/ParticipantStudio.test.tsx src/__tests__/components/studio-lifecycle.test.tsx src/__tests__/components/preparation-delivery.test.tsx electron/__tests__/learning-live-catalog.test.ts --maxWorkers=1
npm run typecheck
npm run lint:changed
npm run verify:pr
npm run docs:check
npm run harness:validate
~~~

Runners locales reutilizados en D:/Pulse Hub/SofLIA-HUB/.tmp/qa-privacy/:
types.cjs --current con --max-old-space-size=6144, lint.mjs y visual.cjs.
La comparación de tipos usa el baseline anterior en .tmp/qa-integration-20261210/.
No se sustituyó el baseline ni se alteraron umbrales/reglas para aprobar.

## Evidencia visual

- [Instructor](fase7-instructor.png).
- [Participante antes](fase7-participant-before.png), [publicado](fase7-participant-published.png)
  y [móvil](fase7-participant-mobile.png).
- [Resultado del harness](fase7-visual.json).

## Revisión propia y límites

Revisión de diff: solo fuentes de las fronteras afectadas, pruebas, OpenSpec y
documentación. Los cambios previos de fases 5/6 permanecen. Una sincronización
inicial añadió diferencias ajenas en contratos; se retiraron exclusivamente las
generadas por esta fase, con autorización expresa del usuario. Los originales
quedaron intactos; la matriz actualizada está en el worktree. No hay dependencia,
canal, migración ni secreto nuevo. La revisión independiente antes de archivar
sigue pendiente; no se archivó el cambio.

La ruta de pruebas usa adaptador SQL sintético, no PostgREST; Auth/Storage son
ficticios. Para el acuse de la carrera se inyecta una lectura tardía, y su lector
real tiene la suite preparation-delivery-server ejecutada por separado. La
publicación se aplica con el reducer real y se persiste en PGlite; no se afirma
recorrido completo del RPC de publicación desde navegador. La suite de migración
existente cubre permisos directos y RPC en PostgreSQL embebido, no RLS remoto.

Los archivos añadidos al material del grupo ya están publicados; staged no forma
parte del snapshot. La lectura firma solo los paths proyectados. Una URL antes
autorizada puede seguir vigente hasta 900 s; no se revocan archivos descargados.
Revocación se detecta al operar/actualizar o por invalidación/heartbeat; sin
conexión no se promete borrado instantáneo de contenido ya recibido.

Faltan: plantilla nueva real aprobada/programación única/preparación sin envío
manual; migración pendiente 20261211120000; apertura/login con instalación y cuenta
QA reales; participante QA y Empresa Demo separados; webhook auténtico revisado
por el compañero; publicación regenerada de Architect y P2 de medios/título/
errores transitorios. Sin marcar esos casos operativos como resueltos.

[Matriz QA-F7](../../../../docs/reports/qa-taller-ia-educacion/fase-7-privacidad-aislamiento.md).

## Cierre de verificación

Pasada final de Hub: typecheck aprobado y lint incremental de 33 fuentes sin deuda nueva.
Academy: 53 pruebas de API/dominio y 12 adicionales de SQL aprobadas; lint de 24
fuentes sin incidencias nuevas y diez diagnósticos de tipos idénticos a la base.
Tras la documentación: docs:check aprobó 1238 archivos, harness:validate aprobó
25 rutas/10 skills y OpenSpec validó este cambio en modo estricto. Diff final
revisado; se retiraron dos líneas vacías finales añadidas por esta fase.
El gate global sigue parcial por Python 3.12; revisión independiente y QA real pendientes.
