# Fase 6 · Verificación de preparación automática

Fecha: 2026-12-11, CDMX. Estado: implementación y comprobaciones locales, sin
despliegue. Academy y Hub: worktrees hermanos bajo
`C:/Users/Lordg/.codex/worktrees/qa-session-administration/`, rama
`codex/qa-academy-hub-opening`. Se preservan los cambios locales de fase 5.
Bases: Academy `5df5e5863`, Hub `84c2b82a`. Sin commits ni pushes en esta fase.

## Diagnóstico y solución

La carga automática ya existía: reserva, transformación del manifiesto, copia
privada de assets y finalización transaccional. No se confirmó una falla nueva
de almacenamiento en producción. El test rojo SQL sí aceptó una sesión con
`engine_preparation` ausente: «promise resolved instead of rejecting».

La migración de Academy `20261211120000_hybrid_preparation_receipt.sql` incorpora
un trigger de inserción que compara preparación, escenas, materiales, quizzes y
prácticas contra el paquete aprobado y sus rutas privadas. Comprueba que los
archivos referidos quedaron adjuntos al mismo ID. Error revierte la creación.
El vínculo conserva acuse temporal y revisiones en esa transacción; no hay
backfill ni reimportación de estados históricos. La transformación existente
se extrae a una función pura, usada por el programador y las pruebas de SQL.

`readPreparationDelivery` consulta solo después de autorizar la sesión y filtra
el tenant también en el join privado. Participantes no consultan ese cliente.
La ficha de Academy y el panel de Hub muestran disponible, ausente, modificada o
indisponible; recuperar es una lectura, no otra importación. Fecha histórica
desconocida permanece nula. Hub negocia el campo de snapshot con
`X-Soflia-Studio-Preparation-Receipt: 1`, mediante el canal/contratos existentes.
Clientes anteriores no reciben campos adicionales no negociados. Hub rechaza
acuses privados de participantes y disponibles sin preparación.

## Evidencia ejecutada

- **Academy: 79 pruebas aprobadas en 13 archivos** de programación, preparación,
  documentos, UI y negociación. La pasada final posterior de SQL/UI/lifecycle
  aprobó **36 pruebas en tres archivos**, con solapamiento; no se suman como casos
  independientes. Incluye guardas de permisos y recuperación añadidas al cierre.
  La última pasada SQL aprobó sus **29 casos**, incluida reejecución de DDL con
  datos existentes sin fabricar fecha ni modificar preparación.
- **Hub: 46 pruebas aprobadas en cuatro archivos** de transporte del estudio,
  dominio, ciclo de vida y acuse/panel. No hay canal IPC nuevo.
- SQL real mediante PGlite, con esquema sintético y migraciones del repositorio.
  Orquestadores reales con transporte de Storage/Video SDK simulado, separados
  del recorrido SQL. Transformador real → SQL → lectura de acuse → proyección
  privada comprobados en una misma prueba. Esto no equivale a Next/PostgREST y
  Hub instalado conectados en vivo.
- Escenarios: depósito completo, ausencia, bancos alterados, assets sin adjuntar,
  fallo de copia anterior al proveedor, respuesta perdida, reserva/vínculo único,
  corrección posterior preservada, tenant ajeno, participante y permisos públicos.
- Hub: `npm run typecheck` aprobado; `npm run lint:changed` sin deuda nueva.
- Academy: chequeo de features por TypeScript API sobre el tsconfig establecido:
  diez diagnósticos idénticos a la base, ninguno nuevo. No se declara aprobado
  el chequeo global. Runner temporal con heap de 6144 MB. Lint de 20 fuentes
  nuevas/modificadas comparado con main, sin incidencias nuevas. Como antes, se
  resuelve el preset mal nombrado solo en el runner, con las mismas reglas.
- `npm run verify:pr`: parcial por falta de **Python 3.12.x**. Aprobaron
  adaptadores, arnés, cadena de suministro, CI, runtime Electron estable,
  documentación, semilla de skills, **174 especificaciones y 71 pruebas de
  tooling**. Se detuvo en `python-tools:test`; no alcanzó cobertura global ni
  build. Tipos/lint de Hub se ejecutaron aparte. No se cambió la compuerta.
- Revisión visual local con componentes reales, perfiles sintéticos y tráfico
  solo loopback: mismo literal de acuse en ambas apps, 390 px sin desbordamiento,
  fallo visible, actualización por teclado y ocultación al participante. Sin
  medios ni solicitudes reales de proveedor. Fixture local:
  `D:/Pulse Hub/SofLIA-HUB/.tmp/qa-preparation/visual.cjs`.

La primera pasada de UI descubrió una diferencia de formato horario de Intl;
se fijó explícitamente el ciclo de 24 horas en ambas apps, manteniendo la
aserción de las 14:00 CDMX. Otra aserción de prueba se corrigió para el caso de
respuesta ausente. La prueba roja de integridad se ejecutó antes de incluir la
migración; después aprobó sin debilitarla. Fixtures antiguas con estado incompleto
se sustituyeron por el transformador real y conservaron sus comprobaciones.

## Comandos reproducibles

Academy, desde su raíz:

```powershell
npm run test --workspace=apps/web -- src/lib/course-import/__tests__/hybrid-publication-decision.test.ts src/features/live/__tests__/automatic-preparation-flow.test.ts src/features/live/__tests__/hybrid-publication-scheduling.test.ts src/features/live/__tests__/hybrid-scheduling-service.test.ts src/features/live/__tests__/hybrid-scheduling-retry.test.ts src/features/live/__tests__/video-schedule.test.ts src/features/live/__tests__/preparation-delivery.test.tsx src/features/live/__tests__/preparation-delivery-server.test.ts src/features/live/__tests__/engine-conduction.test.ts src/features/live/__tests__/engine-documents.test.ts src/features/live/__tests__/studio-participation-route.test.ts src/features/live/__tests__/video-lifecycle-ui.test.tsx src/features/live/__tests__/hybrid-publication-workspace.test.tsx --maxWorkers=1 --pool=threads
```

Hub, desde su raíz:

```powershell
npm run test -- electron/__tests__/learning-studio-access.test.ts src/__tests__/components/preparation-delivery.test.tsx src/__tests__/services/live-studio-domain.test.ts src/__tests__/components/studio-lifecycle.test.tsx --maxWorkers=1
npm run typecheck
npm run lint:changed
npm run verify:pr
```

## Capturas

- [Academy escritorio](fase6-academy-desktop.png), [móvil](fase6-academy-mobile.png)
  y [preparación ausente](fase6-academy-missing.png).
- [Hub escritorio](fase6-hub-desktop.png), [móvil](fase6-hub-mobile.png)
  y [preparación ausente](fase6-hub-missing.png).
- [Resultado visual](fase6-visual.json): «Carga confirmada: 11 dic 2026, 14:00 · CDMX»
  es un dato sintético, no el acuse de la sesión histórica.

## Revisión propia y operación pendiente

Se intentó refutar que bastaba una revisión nominal para confirmar carga:
ausencia/bancos alterados revocan la finalización. Se revisaron transacción,
rutas, assets, orden de reserva, privacidad, proyección, negociación, caller
académico, consulta de recuperación y conservación de cambios posteriores.
RLS de la tabla sigue cerrado para clientes; trigger sin permiso público/RPC.
La revisión independiente previa al archivo sigue pendiente.

La migración es aditiva y reentrante, sin escaneo/backfill. El lock DDL puede
interferir con programación concurrente: operación futura debe pausar y drenar
programaciones, aplicar en SOFIA antes de publicar Academy y distribuir Hub.
Revertir aplicación conserva columnas/acuse. Retirar el trigger exige una
migración aprobada, conserva datos y retira la validación. No borrar reservas
para reintentar ni reimportar sobre trabajo existente. No se realizó operación
remota, conexión audiovisual, instalación ni despliegue en esta fase.

Falta plantilla nueva real aprobada desde Architect, almacenamiento y proveedor,
sesión nueva con la cuenta QA en ambas apps, API/Hub completo y participante/
Empresa Demo. PGlite no acredita contención entre conexiones PostgreSQL reales.
El webhook Zoom y los demás pendientes operativos conservan su estado.

[Casos y matriz QA-F6-01 a QA-F6-08](../../../../docs/reports/qa-taller-ia-educacion/fase-6-preparacion-automatica.md).
