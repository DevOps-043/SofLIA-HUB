import type { BrowserNavigationOptions } from '../../src/shared/browser-navigation';
import type { BrowserSensitiveHandoff } from '../../src/shared/browser-sensitive-handoff';
import type { BrowserAgentTaskState } from '../../src/shared/browser-agent-control';
import type { BrowserTabGroup } from './platform-types';
import type { BrowserNavigationSafetyVerdict } from './safe-navigation';
import { BROWSER_HOME_URL } from '../../src/shared/browser-home';

/**
 * Particion global anterior al aislamiento por usuario. Ya no se usa para
 * navegar: las vistas nacen en la particion del perfil del usuario con sesion
 * activa (`integrated-browser/profile-scope.ts`). Se conserva documentada porque
 * los datos de las instalaciones anteriores siguen ahi.
 */
export const LEGACY_INTEGRATED_BROWSER_PARTITION = 'persist:soflia-integrated-browser';
export const INTEGRATED_BROWSER_HOME = BROWSER_HOME_URL;
export const INTEGRATED_BROWSER_AGENT_VIEWPORT_TIMEOUT_MS = 8_000;
export const INTEGRATED_BROWSER_MAX_TABS = 500;
export const INTEGRATED_BROWSER_MAX_LIVE_TABS = 8;
/** Pestañas ocultas recientes que se conservan materializadas para volver sin recarga. */
export const INTEGRATED_BROWSER_WARM_BACKGROUND_TABS = 1;
/** Una pestaña fría conserva su renderer durante este margen antes de liberarlo. */
export const INTEGRATED_BROWSER_COLD_TAB_GRACE_MS = 90_000;
/** Con la ventana oculta se prioriza memoria, pero se conserva la pestaña más reciente. */
export const INTEGRATED_BROWSER_HIDDEN_WINDOW_GRACE_MS = 30_000;
/** Reintento acotado cuando una pestaña fría sigue protegida por trabajo transitorio. */
export const INTEGRATED_BROWSER_RESOURCE_RETRY_MS = 30_000;
export const INTEGRATED_BROWSER_MAX_DETACHED_WINDOWS = 4;
export const INTEGRATED_BROWSER_OBSERVATION_INTERVAL_MS = 10_000;
export const INTEGRATED_BROWSER_OBSERVATION_IDLE_MS = 4_000;
/** Las aplicaciones multimedia necesitan terminar XHR y render diferido sin
 * competir con el readback del compositor. La inspeccion explicita no usa
 * estos retrasos. */
export const INTEGRATED_BROWSER_MEDIA_OBSERVATION_INTERVAL_MS = 30_000;
export const INTEGRATED_BROWSER_MEDIA_OBSERVATION_IDLE_MS = 12_000;
/** Reprogramacion minima entre eventos de entrada seguidos. */
export const INTEGRATED_BROWSER_DEFER_THROTTLE_MS = 250;
/** Margen para que la seleccion se asiente antes de leerla y adjuntarla al chat. */
export const SELECTION_PROBE_DELAY_MS = 220;
export const INTEGRATED_BROWSER_OBSERVATION_MAX_EDGE = 1_024;
/** Calidad JPEG de la percepcion enviada al modelo. */
export const INTEGRATED_BROWSER_OBSERVATION_QUALITY = 80;
/** Calidad JPEG del respaldo visual mostrado mientras la vista esta oculta. */
export const INTEGRATED_BROWSER_BACKDROP_QUALITY = 92;
/**
 * Separacion minima entre capturas explicitas consecutivas. `capturePage` a
 * resolucion completa compite con el compositor de la pagina; sin este margen,
 * un muestreo de cuadros seguidos degrada la reproduccion que se quiere mirar.
 */
export const INTEGRATED_BROWSER_EXPLICIT_CAPTURE_MIN_GAP_MS = 350;

/**
 * Estado del reproductor de la pestaña activa.
 *
 * Decide la ruta de evidencia del turno: un video publico direccionable viaja
 * al proveedor por su URI —con su pista de audio y sin transferirlo desde el
 * equipo—, y cualquier otro reproductor degrada a un muestreo de cuadros.
 */
export interface BrowserPlayerState {
  hasVideo: boolean;
  /** Posicion de reproduccion en segundos, o null si no pudo leerse. */
  currentTimeSeconds: number | null;
  durationSeconds: number | null;
  paused: boolean;
  /** URI publica del medio cuando el destino es direccionable. */
  publicVideoUrl: string | null;
}

/** Resultado de la captura explicita: exito o degradacion declarada. */
export type BrowserExplicitCapture =
  | { ok: true; screenshot: string; capturedAt: string; url: string }
  | {
    ok: false;
    reason: 'navegador-no-visible' | 'captura-vacia' | 'contenido-protegido' | 'captura-fallida';
    detail: string;
  };

export type IntegratedBrowserViewMode = 'single' | 'split' | 'overlay';

export interface IntegratedBrowserTabState {
  id: string;
  /** Asociación temporal emitida por main al convertir una apertura web. */
  openedBy?: { tabId: string; at: number };
  url: string;
  title: string;
  isLoading: boolean;
  error: string | null;
  /** Revisión del destino actual o del último intento bloqueado; no se persiste. */
  navigationSafety?: BrowserNavigationSafetyVerdict | null;
  sensitiveHandoff?: BrowserSensitiveHandoff | null;
  isSuspended: boolean;
  isDetached: boolean;
  muted: boolean;
  /** La pestaña reproduce audio ahora mismo; alimenta el icono de sonido. */
  audible: boolean;
  zoomFactor: number;
  find: {
    query: string;
    activeMatchOrdinal: number;
    matches: number;
    finalUpdate: boolean;
  } | null;
  pinned: boolean;
  groupId: string | null;
  position: number;
}

export interface IntegratedBrowserState {
  /** Invalida paneles locales sin revelar la identidad del perfil. */
  profileRevision?: number;
  credentialUnlocked?: boolean;
  url: string;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  isVisible: boolean;
  agentControlling: boolean;
  agentTask?: BrowserAgentTaskState | null;
  agentPolicyPromptIds?: string[];
  error: string | null;
  tabs: IntegratedBrowserTabState[];
  activeTabId: string | null;
  primaryTabId: string | null;
  secondaryTabId: string | null;
  viewMode: IntegratedBrowserViewMode;
  /** La pagina pidio pantalla completa y la vista cubre la ventana. */
  isFullscreen: boolean;
  tabLayout: 'horizontal' | 'vertical';
  groups: BrowserTabGroup[];
  canReopenClosedTab: boolean;
  restoreAvailable: { tabCount: number; savedAt: string; cleanExit: boolean } | null;
}

export type IntegratedBrowserViewport = import('../../src/shared/browser-navigation').BrowserViewport;

export interface IntegratedBrowserResult {
  success: boolean;
  state?: IntegratedBrowserState;
  error?: string;
}

export interface IntegratedBrowserCaptureResult extends IntegratedBrowserResult {
  screenshot?: string;
}

export interface BrowserDomControl {
  ref: string;
  tag: string;
  role: string;
  name: string;
  text: string;
  type: string;
  href: string;
  disabled: boolean;
  checked: boolean | null;
  options?: string[];
  rect: { x: number; y: number; width: number; height: number };
  scope: string;
}

/**
 * Imagen de contenido de la pagina. Se expone para que el agente pueda
 * reutilizar el material grafico que el usuario ya esta viendo en vez de
 * generar uno nuevo. Solo entran las de tamano real: los iconos y los pixeles
 * de seguimiento no aportan y ensucian la observacion.
 */
export interface BrowserDomImage {
  url: string;
  alt: string;
  width: number;
  height: number;
}

export interface BrowserDomSnapshot {
  title: string;
  url: string;
  language: string;
  text: string;
  headings: Array<{ level: number; text: string; scope: string }>;
  landmarks: Array<{ role: string; name: string; scope: string }>;
  controls: BrowserDomControl[];
  images: BrowserDomImage[];
  frames: Array<{ title: string; url: string; accessible: boolean }>;
  viewport: { width: number; height: number; scrollX: number; scrollY: number; documentWidth: number; documentHeight: number };
  truncated: boolean;
  matchedLinkRef?: string | null;
}

export interface BrowserObservationSnapshot {
  id: string;
  sequence: number;
  capturedAt: string;
  tabId: string;
  screenshot?: string;
  dom: BrowserDomSnapshot;
}

export interface BrowserElementTargetSummary {
  ref: string;
  tag: string;
  role: string;
  name: string;
  type: string;
  href: string;
  disabled: boolean;
  editable: boolean;
  x: number;
  y: number;
  occluded: boolean;
}

export interface BrowserInteractionOutcome {
  target: BrowserElementTargetSummary;
  warning: string | null;
}

export interface BrowserObservationStatus {
  enabled: boolean;
  capturing: boolean;
  intervalMs: number;
  lastCapturedAt: string | null;
  lastError: string | null;
}

export interface IntegratedBrowserObservationResult extends IntegratedBrowserResult {
  observation?: BrowserObservationSnapshot | null;
  observationStatus?: BrowserObservationStatus;
}

export interface IntegratedBrowserOpenInput extends BrowserNavigationOptions {
  url?: string;
}

export interface IntegratedBrowserNavigateInput extends BrowserNavigationOptions {
  target: string;
}

export interface IntegratedBrowserTabInput {
  tabId: string;
}

export interface IntegratedBrowserViewModeInput {
  mode: IntegratedBrowserViewMode;
  secondaryTabId?: string;
}

export interface BrowserHistoryEntry {
  id: string;
  url: string;
  title: string;
  visitedAt: string;
}

export interface BrowserCredentialMetadata {
  id: string;
  origin: string;
  username: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrowserCredentialSaveInput {
  id?: string;
  username: string;
  password: string;
}

export interface BrowserCredentialHealth {
  id: string;
  weak: boolean;
  reused: boolean;
  reasons: string[];
}

export type BrowserExtensionStatus = 'loaded' | 'disabled' | 'error';

export interface BrowserExtensionMetadata {
  catalogId?: string;
  catalogRevision?: string;
  siteAccess?: string[];
  installId: string;
  extensionId: string | null;
  name: string;
  version: string;
  permissions: string[];
  hostPermissions: string[];
  enabled: boolean;
  status: BrowserExtensionStatus;
  error: string | null;
}

export interface BrowserExtensionInstallPreview {
  catalogName?: string;
  updateName?: string;
  token: string;
  name: string;
  version: string;
  permissions: string[];
  hostPermissions: string[];
}

/**
 * Permisos que el navegador integrado administra por origen. La lista es la
 * traduccion de los nombres de Electron a las categorias que el usuario
 * reconoce en el panel del candado: `media` se abre en camara y microfono
 * porque se conceden por separado, y los permisos de dispositivo (`usb`,
 * `serial`, `hid`, `bluetooth`, MIDI) quedan fuera a proposito: se deniegan
 * siempre y no son configurables.
 */
export const BROWSER_SITE_PERMISSION_KINDS = [
  'camera',
  'microphone',
  'geolocation',
  'notifications',
  'display-capture',
  'clipboard-read',
  'idle-detection',
  'window-management',
  'fullscreen',
  'pointer-lock',
  'keyboard-lock',
  'speaker-selection',
  'protected-media',
] as const;

export type BrowserSitePermissionKind = (typeof BROWSER_SITE_PERMISSION_KINDS)[number];

export type BrowserSitePermissionState = 'ask' | 'granted' | 'denied';

/**
 * Estado inicial de cada permiso. Reproduce el criterio de un navegador de
 * escritorio: lo que abre un dispositivo, publica notificaciones o revela
 * presencia se pregunta; lo que solo altera la presentacion de la pagina y ya
 * exige un gesto del usuario en Chromium se concede sin interrumpir.
 */
export const BROWSER_SITE_PERMISSION_DEFAULTS: Record<BrowserSitePermissionKind, BrowserSitePermissionState> = {
  camera: 'ask',
  microphone: 'ask',
  geolocation: 'ask',
  notifications: 'ask',
  'display-capture': 'ask',
  'clipboard-read': 'ask',
  'idle-detection': 'ask',
  'window-management': 'ask',
  fullscreen: 'granted',
  'pointer-lock': 'granted',
  'keyboard-lock': 'granted',
  'speaker-selection': 'granted',
  'protected-media': 'granted',
};

export const BROWSER_SITE_PERMISSION_LABELS: Record<BrowserSitePermissionKind, string> = {
  camera: 'Cámara',
  microphone: 'Micrófono',
  geolocation: 'Ubicación',
  notifications: 'Notificaciones',
  'display-capture': 'Compartir pantalla',
  'clipboard-read': 'Leer el portapapeles',
  'idle-detection': 'Detección de inactividad',
  'window-management': 'Gestión de ventanas',
  fullscreen: 'Pantalla completa',
  'pointer-lock': 'Bloqueo del puntero',
  'keyboard-lock': 'Bloqueo del teclado',
  'speaker-selection': 'Elegir la salida de audio',
  'protected-media': 'Contenido protegido',
};

export interface BrowserSitePermissionDecision {
  state: BrowserSitePermissionState;
  decidedAt: string;
}

export interface BrowserSitePermissionEntry {
  kind: BrowserSitePermissionKind;
  label: string;
  state: BrowserSitePermissionState;
  /** Verdadero cuando la pagina lo solicito durante esta sesion del navegador. */
  requested: boolean;
}

/**
 * Aviso de permiso que el proceso main delega al renderer. Los permisos que la
 * pagina pide a la vez viajan juntos: un navegador pregunta una sola vez por
 * "camara y microfono", no una vez por cada uno.
 */
export interface BrowserPermissionPromptRequest {
  id: string;
  origin: string;
  kinds: BrowserSitePermissionKind[];
  /** Etiquetas legibles de `kinds`, en el mismo orden. */
  labels: string[];
}

export interface BrowserSitePermissionSummary {
  origin: string | null;
  url: string;
  secure: boolean;
  permissions: BrowserSitePermissionEntry[];
}
