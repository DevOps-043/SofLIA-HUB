# Fase 8 · verificación local del P2

Fecha: 2026-12-11, CDMX. Worktrees existentes bajo
C:/Users/Lordg/.codex/worktrees/qa-session-administration/, rama
codex/qa-academy-hub-opening. Se conservaron fases 5–7 sin commit. Cambios de esta
fase en Academy; Hub recibe OpenSpec y documentación. Architect no modificado.

## Reproducción y alcance

Pruebas rojas iniciales: TypeError de red se mostraba como Failed to fetch;
HTML 502 generaba detalle del parser; faltaba explicación del título; la interfaz
no ofrecía recuperar el detalle; cambiar YouTube a Vimeo con ID igual conservaba
la activación. Pasaron después sin rebajar aserciones. El error de un iframe se
inyecta por su callback en las pruebas unitarias porque JSDOM no reproduce el
fallo de red del navegador; el componente real se mantiene en el árbol.

liveFetch conserva forma de requests, mensajes de dominio y resultado genérico;
normaliza excepciones de red/JSON. Talleres híbridos revalida la clave exacta de
lista o revisión, sin reintentos automáticos nuevos de POST. SWR no reintenta
automáticamente esas dos lecturas tras error; el usuario conserva selección y
decide cuándo recuperarlas. La reserva/requestId de programación no se cambia.

Título: se explica la regla ya existente, no se renombra el aula. Un título de
plantilla normal prevalece sobre una etiqueta enviada por el cliente; uno >160
requiere un título breve explícito. No se determinó la petición exacta usada
para la sesión histórica. No se atribuye su resultado remoto a una causa no vista.

## Verificación ejecutada

- **52/52 pruebas en 11 archivos** de cliente/UI, programación, reproductor,
  política multimedia, HLS, IDs portables, ruta privada, reserva/preparación y
  privacidad de fase 7. No equivalen a probar red, PostgREST o proveedores reales.
- MP4 generado con FFmpeg desde testsrc2 (320×180, H.264, 2 s, sin audio) en
  .tmp/qa-p2/synthetic.mp4. Reproductor real en Chromium, carga por redirección
  local y HTTP Range: duración 2 s, siete eventos de progreso y onComplete una vez.
- YouTube/Vimeo: montaje y URLs previstos, activación por fuente y carga de iframe
  con contenido interceptado antes de salir del navegador. No hubo streaming ni
  acceso a cuentas reales de esos servicios.
- Ruta privada de Academy real con SessionService/Storage simulados: actor desde
  sesión, 401 antes de resolver, 404 sin firma, error seguro, redirección 307,
  no-store/no-referrer y firma de 300 s. No se llamó a Supabase real.
- UI local con componentes reales y SWR: fallo de lista y detalle, recuperación
  por botón, título visible y móvil 390 px sin desbordamiento. El harness
  comprueba cero programación/aprobación/activación. Capturas móvil y MP4 inspeccionadas.
- Lint comparativo de Academy: **32 fuentes sin incidencias nuevas**. Se mantiene
  el runner previo del preset mal nombrado, con las mismas reglas y configuración
  del proyecto sin modificar.

## Comandos reproducibles

Academy, desde raíz del worktree:

~~~powershell
npm run test --workspace=apps/web -- src/features/live/__tests__/live-client.test.ts src/features/live/__tests__/hybrid-publication-workspace.test.tsx src/features/live/__tests__/hybrid-publication-scheduling.test.ts src/core/components/VideoPlayer/__tests__/VideoPlayer.test.tsx src/lib/media/__tests__/media-playback-policy.test.ts src/lib/media/__tests__/hls-source.test.ts src/lib/course-import/__tests__/hybrid-publication-route.test.ts 'src/app/api/courses/hybrid-media/[courseId]/[assetId]/__tests__/route.test.ts' src/features/live/__tests__/automatic-preparation-flow.test.ts src/features/live/__tests__/hybrid-scheduling-retry.test.ts src/features/live/__tests__/privacy-isolation.test.ts --maxWorkers=1 --pool=threads
~~~

Runners de tipos/lint/visual en D:/Pulse Hub/SofLIA-HUB/.tmp/qa-p2/:
types.cjs --current con Node --max-old-space-size=6144, lint.mjs y visual.cjs.
El runner de tipos utiliza tsconfig.typecheck.features.json y compara
file/code/message con el baseline previo. No se modifica configuración ni umbral.

Hub, documentación y gate:

~~~powershell
npm run docs:check
npm run harness:validate
npm run verify:pr
~~~

## Evidencia visual

- [Fallo y recuperación de lista](fase8-list-recovery.png).
- [Origen del título](fase8-template-title.png) y [móvil](fase8-template-mobile.png).
- [MP4 sintético](fase8-mp4.png), [resultados](fase8-visual.json).

Los controles de simulación pertenecen al harness, no al flujo del producto.
El primer build del harness necesitó resolveDir en el stub de Next; una primera
pasada de embebidos se reforzó esperando la respuesta interceptada de Vimeo,
en vez de tomar la carga visual como reproducción confirmada.

## Revisión y límites

Sin dependencias, canales IPC, migraciones, datos productivos ni .env modificados.
La prueba de títulos conserva preparación y duración. Los IDs del contrato de
recorrido son válidos y referencias ajenas se rechazan; no se regeneró el plan
de Architect. Se corrigen dos IDs duplicados introducidos en la documentación
de fase 7: privacidad usa DEC-QA-024/025 y esta fase DEC-QA-026/027/028.
No se reutilizan los IDs anteriores de apertura/autenticación.

Las copias de consulta de originales no se tocaron. No hubo commit, push,
publicación de instalador, SQL remoto, aprobación/despliegue ni operación Zoom.

Pendientes: reproducción real MP4/YouTube del taller y Vimeo independiente;
nueva validación/publicación de Architect con plan y cuatro asignaciones;
plantilla nueva/programación única/preparación automática; migración
20261211120000; apertura Chrome/Windows con login e instalación; participante QA y
Empresa Demo separados; webhook a cargo del compañero. No se declara QA cerrado.

[Casos QA-F8 y matriz](../../../../docs/reports/qa-taller-ia-educacion/fase-8-recuperacion-titulo-medios.md).

## Tipos y revisión final

El chequeo final de features de Academy conserva diez diagnósticos exactamente
iguales al baseline anterior (file/code/message), sin diagnósticos nuevos. Incluye
el reproductor importado por el flujo de lecciones. No es un typecheck global
aprobado. El diff revisado mantiene los cambios de fases anteriores y añade solo
el cliente de lectura, UI de Talleres híbridos, estado del reproductor, pruebas
y traducciones es/en/pt de esta fase. Sin cambios de esquema o integración nativa.

Documentación validada por el gate: 1240 Markdown con enlaces válidos, arnés
25 rutas/10 skills y 174 cambios OpenSpec válidos. El inventario de Hub mantiene
890 archivos de prueba: las fuentes nuevas de esta fase pertenecen a Academy.

Cierre del gate de esta fase: 71/71 pruebas de tooling aprobadas; verify:pr
se detuvo en python-tools:test por falta de Python 3.12.x, sin omitirlo ni cambiar
umbrales. No llegó a cobertura global ni build. Hub no cambió código runtime en
esta fase. El P2 está atendido localmente; no acredita cierre operativo del QA.
