# Verificación local de la fase 1

Fecha: 10 de diciembre de 2026, CDMX. Estado: implementación local verificada en flujos dirigidos; compuertas globales con bloqueos declarados. Sin producción.

## Academy · regresión

Ejecutado desde el worktree SofLIA-Learning:

`npm run test --workspace=apps/web -- src/features/live/__tests__ src/features/instructor src/app/api/auth/live src/app/api/instructor --maxWorkers=2`

**44 archivos, 298/298 pruebas aprobadas** en la última pasada completa (09:41 CDMX). Incluye **40 pruebas nuevas dirigidas**: 27 de migración/permisos/integridad, 4 de integración HTTP Academy–Hub y 9 de UI/horarios. Se probaron estados, acceso del instructor nuevo/anterior, aislamiento, destino revocado, conservación del aula, reserva/cancelación de invitación y rollback de auditoría. Se aplican ambas migraciones dos veces en PostgreSQL embebido PGlite con datos sintéticos. El esquema de soporte para tablas no modificadas es una fixture reducida; no es una copia de producción.

La primera pasada ampliada detectó cuatro fallos por la fecha fija vencida del test existente video-schedule; se cambió a un instante futuro relativo sin debilitar las aserciones. La última pasada ya incluye esa corrección y la cancelación de invitación sin cancelar la sesión.

ESLint ejecutado sobre todos los archivos TS/TSX modificados/nuevos mediante el CLI y la configuración de apps/web: **sin incidencias**. `git diff --check`: aprobado.

## Academy · tipos

`npm run type-check --workspace=apps/web`: core pasó tras enlazar las dependencias instaladas de cada workspace. App agotó primero el heap predeterminado de 2 GB; con `NODE_OPTIONS=--max-old-space-size=8192` pudo analizar y reportó deuda de tipos ya presente.

Se compararon diagnósticos de TypeScript con HEAD mediante un host de lectura que usa contenido `git show HEAD:<ruta>` para los archivos modificados y excluye fuentes nuevas de la línea base, sin revertir el worktree. Se conserva la lista completa en los JSON `academy-types-*` de este directorio. La comparación normaliza ruta, código y mensaje; no usa posiciones de línea que cambian al añadir imports.

- App: **228 baseline / 228 actual, cero diagnósticos nuevos**.
- Features: **10 baseline / 10 actual, cero diagnósticos nuevos**, tras `node node_modules/next/dist/bin/next typegen apps/web`. La primera comparación sin next-env mostró 309/310; el único diagnóstico adicional fue la declaración CSS ausente del componente nuevo. La generación estándar de Next resolvió ese requisito sin declaraciones ficticias ni excepciones de tipos al producto. [Comparación consolidada](academy-types-comparison.json).

La compuerta global de tipos de Academy **no se declara verde**.

## Hub · regresión y compuertas

`npm run test -- electron/__tests__/learning-live-catalog.test.ts src/__tests__/services/learning-live-catalog.test.ts src/__tests__/app/learning-live-session.test.tsx src/__tests__/components/session-agenda-reassignment.test.tsx --maxWorkers=1`: **4 archivos, 26/26 pruebas aprobadas**. Las pruebas nuevas conservan el mismo ID, instructor e instante 08:43 CDMX = 14:43Z al actualizar catálogo sin caché. La tarjeta real muestra el instructor/horario actualizado, conserva los 90 minutos y «Preparar aula» selecciona el mismo ID.

Aprobados por ejecución: `npm run typecheck`, `npm run lint:changed`, `npm run harness:validate`, `npm run docs:check`, `npm run openspec:validate` (166 cambios), `npm run adapters:check`, `npm run audit:supply-chain`, `npm run ci:integrity`, `npm run runtime:stable`, `npm run docs:system:check`, `npm run skills:seed:check` y `npm run test:quality` (**70/70**).

`npm run verify:pr` se ejecutó: superó las etapas anteriores y se detuvo en `python-tools:test` porque requiere **Python 3.12.x**. El inventario instalado muestra Python 3.14.3 y 3.13; no hay 3.12 seleccionado. El mismo requisito falla también en el checkout original. No se instaló otro intérprete ni se debilitó el gate. La suite global `test:coverage` no se alcanzó y **verify:pr no está aprobado**.

La primera ejecución de runtime:stable agotó su comprobación del ejecutable durante la carga paralela; pasó al repetirla sola y en la segunda compuerta. Hub y Academy tuvieron timeouts de arranque de workers durante esa carga: se repitieron con concurrencia acotada y sus pasadas finales no tuvieron errores no manejados.

## Revisión visual

Componente real SessionAdministrationPanel, CSS del producto y API sintética en un servidor efímero ligado solo a 127.0.0.1. Chromium sin interfaz a 1280×1100 y 390×844: confirmación de instructor, reprogramación CDMX, foco, cero errores de página y sin desbordamiento horizontal. Capturas inspeccionadas:

- [Escritorio](academy-confirmacion-desktop.png).
- [Móvil](academy-reprogramacion-mobile.png).

El harness temporal se conserva bajo `.tmp/qa-session-administration/visual` del worktree Academy, fuera del diff. Servidor detenido. No se acredita con esto un E2E autenticado de toda la página ni del escritorio Electron.

## Límites y recuperación

Faltan: revisión independiente antes de archivar, contención con conexiones PostgreSQL independientes, aplicación autorizada de migraciones, QA audiovisual real, SSO/deep link y privacidad con participantes QA reales. Las pruebas de firma no acreditan conexión/grabación real ni revocan tokens previamente emitidos por el proveedor.

Migraciones locales en Academy: `20261210120000_live_session_administration.sql` y `20261210120100_live_catalog_assignment_names.sql`. No se ejecutaron remotamente. Aplicar antes del código con autorización aparte; rollback de aplicación conserva revisiones/auditoría. Las ediciones se corrigen mediante otra edición elegible auditada.

El siguiente P0 permanece abierto: **«Sesión conectada» en Hub frente a «Horario en curso · sin iniciar» en Academy**. No hubo despliegue, SQL de producción, mensajes, reuniones ni calendario real.
