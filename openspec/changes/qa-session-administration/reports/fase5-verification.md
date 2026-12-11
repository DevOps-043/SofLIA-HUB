# Verificación de fase 5 · Apertura y autenticación

Fecha: 2026-12-11, CDMX. Estado: verificado localmente, sin despliegue.
Bases: Hub `84c2b82aed3b1288b67c87385cc8c31745214539`; Academy
`5df5e5863d7ad6466a6e8f44dc76687ca94093e1`.
Ambos worktrees: `C:/Users/Lordg/.codex/worktrees/qa-session-administration/`.
Rama: `codex/qa-academy-hub-opening`. Sin commits ni pushes de esta fase.

## Diagnóstico y cambios

El test rojo de `IntegratedBrowserService` reprodujo el bloqueo del esquema
nativo: cero entregas y aviso de protocolo no permitido. La corrección deriva
solo `learning-session` del origen configurado al router existente, cancela
Chromium y mantiene las políticas de navegación, ámbito y control de agentes.
No utiliza shell, tokens en URL ni conexión automática de medios.

El contrato IPC de descarte cubre handler, servicio main, preload/allowlist y
wrapper tipado. El caller se verifica con `rendererSource`. Main compara el
destino; renderer conserva la solicitud si falla y descarta respuestas tardías.
El login muestra la organización solicitada. PKCE/state/ticket siguen en su
implementación existente. Academy reutiliza una guía traducida en tarjeta/ficha.

## Comprobaciones ejecutadas

- Hub: 15 archivos, **398 pruebas aprobadas**, incluidas navegador, parser,
  preload, descarte, catálogo, acceso a workspace/estudio y SSO.
- Academy: cuatro archivos, **20 pruebas aprobadas** con
  `npm run test --workspace=apps/web -- src/features/live/__tests__/hub-session-launch.test.tsx src/features/live/__tests__/always-available.test.tsx src/features/live/__tests__/session-administration-ui.test.tsx src/features/live/__tests__/video-lifecycle-ui.test.tsx --maxWorkers=1 --pool=threads`.
- Electron nativo: **tres comprobaciones aprobadas** con
  `npm run browser:smoke:native -- --learning-opening-only --electron "D:/Pulse Hub/SofLIA-HUB/node_modules/electron/dist/electron.exe"`.
  Runtime 44.9.3; perfil temporal y tráfico loopback. Comprueba initiator/mainFrame,
  referrer de ventana nueva y bloqueo de subframe con el parser real. No arranca
  el bootstrap completo ni autentica contra producción.
- UI: componentes reales, identidad sintética y tráfico loopback mediante fixture
  local `.tmp/qa-opening/visual.cjs` del workspace original. Revisión de capturas,
  ausencia de desbordamiento a 390 px, guía desplegable y descarte por teclado.
- Hub: `npm run typecheck` aprobado también después de los ajustes finales.
  `npm run lint:changed` aprobado, sin deuda nueva. La repetición focalizada
  posterior de hook y autoridad IPC aprobó sus diez casos.
- Academy: lint comparado con main, cuatro fuentes incluidas las nuevas, sin
  incidencias nuevas. Se resolvió el preset mal nombrado únicamente en el runner
  temporal, con las mismas reglas; no se modificó la configuración del repo.
- Academy: comparación de tipos de features mediante TypeScript API con main
  de la misma base: **10 diagnósticos idénticos**, ninguno nuevo, en archivos
  ajenos a esta fase. El primer runner agotó el heap de 2 GB; la repetición con
  `node --max-old-space-size=6144 .tmp/qa-integration-20261210/academy-main-types.cjs --current`
  completó la comparación. El chequeo global de Academy sigue con deuda previa;
  no se declara aprobado.
- Documentación: enlaces aprobados; catálogo IPC e inventario sincronizados con
  el script establecido (**551 canales, 889 archivos de prueba**). OpenSpec:
  `npx --no-install openspec validate qa-session-administration --strict --no-interactive`
  aprobado.
- `npm run verify:pr`: **parcial/bloqueado por el entorno**. Aprobaron
  adaptadores, arnés, cadena de suministro, CI, runtime estable, documentación,
  semilla de skills, las **174 especificaciones** y **71 pruebas de tooling**.
  Se detuvo en `python-tools:test`: falta Python 3.12.x, igual que en la fase
  anterior. No alcanzó cobertura global ni build. Tipos y lint se ejecutaron
  aparte; no se declara aprobada la compuerta completa. Un intento inicial de
  runtime bajo carga falló; la ejecución aislada y la última compuerta sí
  acreditaron Electron 44.9.3 sin modificar el runtime ni los límites.

La primera prueba de Academy terminó con dos timeouts al iniciar workers forks;
se repitió con threads. La segunda reveló un import de icono omitido, corregido
antes de obtener los 20 casos aprobados. La primera suite ampliada de Hub detectó
una fixture nueva fuera de su describe; se corrigió su aislamiento antes de los
398 casos aprobados. No se debilitaron aserciones para aprobar.

## Evidencia visual

- [Academy escritorio](fase5-academy-desktop.png) y [móvil](fase5-academy-mobile.png).
- [Hub login escritorio](fase5-hub-login-desktop.png) y [móvil](fase5-hub-login-mobile.png).
- [Resultado visual](fase5-visual.json).
- [Resultado Electron nativo](fase5-native.json).

Suite Hub reproducible desde su worktree:

```powershell
npm run test -- electron/__tests__/learning-session-navigation.test.ts electron/__tests__/learning-live-dismiss.test.ts electron/__tests__/learning-live-pending-authority.test.ts electron/__tests__/learning-live-preload.test.ts electron/__tests__/learning-live-catalog-handlers.test.ts electron/__tests__/integrated-browser-service.test.ts electron/__tests__/learning-live-access.test.ts electron/__tests__/learning-workspace-access.test.ts electron/__tests__/learning-studio-access.test.ts electron/__tests__/learning-sso.test.ts src/__tests__/app/learning-live-session.test.tsx src/__tests__/app/learning-room-routing.test.tsx src/__tests__/components/auth-learning-session.test.tsx src/__tests__/contexts/use-learning-sso.test.tsx src/__tests__/services/learning-sso.test.ts --maxWorkers=1
```

## Revisión propia y límites

Revisados límites de confianza, esquema estricto, origen actual frente a referrer,
marcos, redirects, políticas locales/empresariales, ventana oculta, control del
agente, scope/shutdown, canal de descarte, aislamiento por identidad y carreras.
Una petición repetida enfoca el aula sin reiniciar SSO. No cambia ID, plantilla,
preparación, configuración de video, tablas ni APIs de autorización.

Los tests de acceso y SSO simulan transporte; no acreditan canje remoto ni una
identidad real. El smoke nativo valida eventos y parser, y Vitest la integración
del servicio con puertos simulados. Falta Chrome → esquema registrado → Hub
instalado → login real → misma aula, además de la cuenta Empresa Demo.
La revisión es propia; no sustituye la revisión independiente pendiente antes
de archivar. El webhook Zoom continúa pendiente con el compañero informado.

[Cobertura QA-F5-01 a QA-F5-08](../../../../docs/reports/qa-taller-ia-educacion/fase-5-apertura-autenticacion.md).
