import { app } from 'electron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { registerAiGroundingHandler } from '../ai-grounding-handler';
import { registerOpenAIRuntime } from '../openai-runtime';
import { registerImageGenerationHandler } from '../image-generation';
import { registerFlowInferenceHandler } from '../flow-inference';
import { registerGeminiConversation } from '../gemini-conversation';
import { extractProtocolArg, parseAppProtocolCommand } from '../app-protocol';
import { logBootstrapError, runOptionalStep } from './bootstrap-steps';
import { configureMainProcessEnvironment } from './environment';
import { loadMainServiceModules } from './service-modules';
import { createMainServices } from './service-factory';
import { createRuntimeState } from './runtime-state';
import { createWindowControls } from './window-controls';
import { createWhatsAppAgentInitializer } from './whatsapp-agent-init';
import { registerAppLifecycle } from './app-lifecycle';
import { registerMainServiceIpcHandlers } from './service-ipc';
import { registerServiceEvents } from './service-events';
import { registerSummaryIpcHandlers } from './summary-ipc';
import { initializeMainServices, registerPlatformHandlers } from './startup';
import { markBoot } from './boot-timeline';
import { registerAuthStateHandlers } from '../auth-state-handlers';
import { restoreHubSession } from './hub-session';
import { restoreSofiaSession } from './sofia-session';
import { setAuthState } from './auth-state';
import { registerWhatsAppAuthGate } from './whatsapp-auth-gate';
import { startResourceDiagnostics } from '../resource-diagnostics';

/**
 * Registra el esquema `soflia://` en el sistema operativo.
 *
 * En una aplicacion empaquetada basta con el nombre: el ejecutable es la propia
 * aplicacion. En desarrollo NO, porque el ejecutable es `electron.exe` y espera
 * la ruta del script como primer argumento. Si se registra sin ella, el sistema
 * lanza `electron.exe soflia://...` y Electron interpreta la URL como la ruta de
 * la aplicacion, fallando con "Unable to find Electron app at".
 */
function registerAppProtocolClient(): void {
  // `defaultApp` es true cuando Electron corre un script en vez de un binario
  // empaquetado, que es exactamente el caso de desarrollo.
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('soflia', process.execPath, [path.resolve(process.argv[1])]);
    return;
  }

  app.setAsDefaultProtocolClient('soflia');
}

export async function runBootstrap(): Promise<void> {
  const runtimeDirname = path.dirname(fileURLToPath(import.meta.url));
  markBoot('entorno:inicio');
  const env = configureMainProcessEnvironment(runtimeDirname);
  markBoot('entorno:fin');
  // Los módulos pueden consultar variables al evaluarse. Configurarlas antes
  // evita depender del orden accidental de sus imports concurrentes.
  markBoot('modulos:inicio');
  const modules = await loadMainServiceModules();
  markBoot('modulos:fin');
  const protocolCommand = parseAppProtocolCommand(extractProtocolArg(process.argv));
  markBoot('servicios:construir:inicio');
  const services = createMainServices(modules);
  markBoot('servicios:construir:fin');
  const state = createRuntimeState(protocolCommand);
  const controls = createWindowControls({ env, modules, runtimeDirname, services, state });
  const initWhatsAppAgent = createWhatsAppAgentInitializer({ modules, services, state });

  services.meetingPassiveDetectionService.setWhatsAppService(services.waService);

  registerServiceEvents({ modules, services, state, controls });
  registerSummaryIpcHandlers({ modules, services, state });
  registerAiGroundingHandler(() => state.win, () => state.orbWin);
  registerOpenAIRuntime(() => [state.win, state.orbWin]);
  registerImageGenerationHandler(() => [state.win, state.orbWin]);
  registerFlowInferenceHandler(() => [state.win, state.orbWin]);
  registerGeminiConversation(() => [state.win, state.orbWin]);
  registerMainServiceIpcHandlers({ services, state, initWhatsAppAgent });
  registerAppLifecycle({ services, state, controls, stopRemoteNodes: () => modules.remoteNodeService.dispose() });

  await app.whenReady();
  markBoot('app:ready');
  console.log('[BOOT] App ready. Initializing subsystems...');
  const resourceDiagnostics = startResourceDiagnostics({
    enabled: process.argv.includes('--resource-diagnostics'),
    metricsProvider: () => app.getAppMetrics(),
  });
  app.once('before-quit', () => resourceDiagnostics.dispose());
  registerAppProtocolClient();

  modules.MenuManager.setup();
  controls.registerOrbShortcut();
  // Debe registrarse antes de crear la ventana: el renderer publica su estado de
  // sesion apenas monta y el gate del main depende de ese canal.
  const desktopSession = registerAuthStateHandlers(() => state.win, () => state.orbWin);
  registerPlatformHandlers({ modules, services, state, controls });
  await desktopSession.waitForExpiryCleanup();

  // Ventana temprana: crear la ventana antes de la cadena de servicios no
  // esenciales para el primer pintado, de modo que la UI aparezca sin esperar a
  // todo el arranque. Los handlers IPC ya estan registrados arriba, asi que el
  // renderer no encuentra canales ausentes. createOrFocusMainWindow es
  // idempotente: la creacion posterior dentro de initializeMainServices no
  // duplica la ventana. La ventana se revela en `ready-to-show`.
  // Rollback: SOFLIA_STARTUP_LEGACY_ORDER=1 omite la creacion temprana y conserva
  // el orden anterior (ventana creada al final de la cadena de servicios).
  const legacyOrder = process.env.SOFLIA_STARTUP_LEGACY_ORDER === '1';
  const restoreSofiaInMain = legacyOrder || !state.shouldShowInitialWindow;
  if (!restoreSofiaInMain) {
    markBoot('ventana-temprana:inicio');
    controls.createWindow(state.shouldShowInitialWindow);
    markBoot('ventana-temprana:fin');
  }

  // La identidad SOFIA se restaura primero. Es la que gobierna el gate de
  // WhatsApp y las consultas de usuarios/membresias del proceso main.
  markBoot('sesion-sofia:restaurar:inicio');
  if (restoreSofiaInMain && !desktopSession.isExpired()) {
    const sesionSofia = await restoreSofiaSession().catch((error) => {
      logBootstrapError('restoreSofiaSession', error);
      return { status: 'no-disponible', userId: null } as const;
    });
    if (!desktopSession.isExpired() && sesionSofia.status === 'aplicada' && sesionSofia.userId) {
      desktopSession.restored();
      setAuthState({ authenticated: true, userId: sesionSofia.userId });
    }
    console.log(`[BOOT] Sesion SOFIA: ${sesionSofia.status}`);
  }
  markBoot('sesion-sofia:restaurar:fin');

  // La sesion guardada de Lia se restaura ANTES de los servicios: el planificador
  // levanta sus cron durante su init, y sin identidad los cargaria como cliente
  // anonimo, sin encontrar las reglas del usuario. Es tambien lo que permite que
  // WhatsApp y Telegram funcionen sin ninguna ventana abierta.
  markBoot('sesion-hub:restaurar:inicio');
  const sesionHub = desktopSession.isExpired() ? 'sin-sesion' : await restoreHubSession().catch((error) => {
    logBootstrapError('restoreHubSession', error);
    return 'no-disponible' as const;
  });
  console.log(`[BOOT] Sesion del Hub: ${sesionHub}`);
  markBoot('sesion-hub:restaurar:fin');

  // La autoconexion inicial ocurre en `initializeMainServices`; este listener
  // queda para login/logout posteriores y se registra después de restaurar para
  // evitar conectar con servicios todavía no inicializados.
  registerWhatsAppAuthGate({ waService: services.waService, initWhatsAppAgent });
  if (!legacyOrder && restoreSofiaInMain) controls.createWindow(state.shouldShowInitialWindow);

  markBoot('servicios:init:inicio');
  await initializeMainServices({
    modules,
    services,
    state,
    controls,
    initWhatsAppAgent,
    runOptionalStep,
    logBootstrapError,
  });
  markBoot('servicios:init:fin');
}
