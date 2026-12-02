import { HubGlyph, type HubGlyphName } from '../ui/HubGlyph';
import { IconGlyph } from '../ui/IconGlyph';
import './browser-iconography.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BrowserAgentTaskControls } from './BrowserAgentTaskControls';
import { BROWSER_HOME_URL, BROWSER_HOME_TITLE, browserAddressValue, isBrowserHomeUrl } from '../../shared/browser-home';
import { BrowserHomePage } from './BrowserHomePage';
import {
  EMPTY_INTEGRATED_BROWSER_STATE,
  integratedBrowserService,
  type BrowserExtensionMetadata,
  type IntegratedBrowserCaptureResponse,
  type BrowserObservationStatus,
  type BrowserReadingContent,
  type BrowserReadingModeRequest,
  type IntegratedBrowserResponse,
  type IntegratedBrowserState,
} from '../../services/integrated-browser-service';
import { BrowserManagementPanel, type BrowserManagementTab } from './BrowserManagementPanel';
import { BrowserAddressBar } from './BrowserAddressBar';
import { BrowserBookmarksBar, BrowserBookmarkToggle, BrowserExtensionsBar } from './BrowserBookmarksBar';
import { BrowserToolsMenu } from './BrowserToolsMenu';
import { BrowserAppGridMenu } from './BrowserAppGridMenu';
import { useBrowserBookmarks } from './use-browser-bookmarks';
import { BrowserReadingModePanel } from './BrowserReadingModePanel';
import { BrowserTabStrip } from './BrowserTabStrip';
import { BrowserGroupEditor, BrowserVerticalTabs } from './BrowserTabWorkspace';
import { BrowserFindBar } from './BrowserFindBar';
import { BrowserNavigationSafetyNotice } from './BrowserNavigationSafetyNotice';
import { BrowserNetworkErrorPage } from './BrowserNetworkErrorPage';
import { identifyBrowserNetworkFailure } from '../../shared/browser-navigation';
import { BrowserSaveToProject } from './BrowserSaveToProject';
import type { ProjectBrowserTarget } from '../project-workspace/types';
import { BrowserSensitiveHandoffNotice } from './BrowserSensitiveHandoffNotice';
import { scopedPreferenceKey } from '../../services/user-scope';
import { browserShortcutLabel, type BrowserShortcutCommand } from '../../shared/browser-keyboard-shortcuts';
import { rendererShortcutPlatform, useBrowserCommands } from './use-browser-commands';

const UTILITY_BAR_STORAGE_KEY = 'sofLia_integratedBrowserUtilityBarVisible';

/**
 * La vista del navegador es una superficie nativa que se compone por encima del
 * renderer: intercambiarla por el respaldo (o al reves) sin esperar a que el
 * cuadro este pintado deja el area en blanco y se percibe como un refresco de
 * toda la pagina. Dos cuadros garantizan que React ya confirmo el DOM y que el
 * compositor ya lo mostro.
 */
function waitForNextPaint(): Promise<void> {
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame !== 'function') {
      setTimeout(resolve, 0);
      return;
    }
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    requestAnimationFrame(() => requestAnimationFrame(settle));
    // Con la ventana minimizada u oculta el compositor deja de entregar
    // cuadros: sin salvaguarda la barra de direcciones quedaria bloqueada.
    setTimeout(settle, PAINT_WAIT_FALLBACK_MS);
  });
}

const PAINT_WAIT_FALLBACK_MS = 120;

export function IntegratedBrowserPanel(props: {
  projectTarget?: ProjectBrowserTarget;
  onClose?: () => void;
  maximized?: boolean;
  onToggleMaximize?: () => void;
  viewportInsets?: { left: number; right: number; top?: number; bottom?: number };
  onContentTopChange?: (offset: number) => void;
  chatVisible?: boolean;
  onShowChat?: () => void;
}) {
  const { onContentTopChange } = props;
  const rootRef = useRef<HTMLElement>(null);
  const mountedRef = useRef(true);
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewportInsetsRef = useRef({ left: 0, right: 0, top: 0, bottom: 0 });
  const lastViewportRef = useRef<string | null>(null);
  const viewportRequestRef = useRef(0);
  const viewportProfileRef = useRef<number | null>(null);
  const suggestionsBottomRef = useRef<number | null>(null);
  const currentUrlRef = useRef(EMPTY_INTEGRATED_BROWSER_STATE.url);
  const shellHomeRef = useRef(true);
  const extensionRequestIdRef = useRef(0);
  const addressEditingRef = useRef(false);
  const addressInputRef = useRef<HTMLInputElement>(null);
  const managementTabRef = useRef<BrowserManagementTab | null>(null);
  const suggestionOverlayRef = useRef(false);
  const suggestionOverlayRequestIdRef = useRef(0);
  const suggestionOpenPromiseRef = useRef<Promise<void> | null>(null);
  const suggestionRestorePromiseRef = useRef<Promise<void> | null>(null);
  const readingModeRef = useRef<BrowserReadingContent | null>(null);
  const appDialogOpenRef = useRef(false);
  const [state, setState] = useState<IntegratedBrowserState>({ ...EMPTY_INTEGRATED_BROWSER_STATE, url: BROWSER_HOME_URL, title: BROWSER_HOME_TITLE });
  const [address, setAddress] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [managementTab, setManagementTab] = useState<BrowserManagementTab | null>(null);
  const [managementSnapshot, setManagementSnapshot] = useState<string | null>(null);
  const [suggestionSnapshot, setSuggestionSnapshot] = useState<string | null>(null);
  /**
   * Rectangulo que ocupaba la vista nativa al capturar el respaldo, ya en
   * coordenadas del contenedor. Sin el, el respaldo se estiraba al espacio
   * disponible y la pagina aparecia ampliada mientras el panel estaba abierto.
   */
  const [snapshotStyle, setSnapshotStyle] = useState<CSSProperties | null>(null);
  const [utilityBarVisible, setUtilityBarVisible] = useState(readStoredUtilityBarVisible);
  const [toolbarExtensions, setToolbarExtensions] = useState<BrowserExtensionMetadata[]>([]);
  const [readingContent, setReadingContent] = useState<BrowserReadingContent | null>(null);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [findVisible, setFindVisible] = useState(false);
  const [groupEditorTabId, setGroupEditorTabId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [appGridOpen, setAppGridOpen] = useState(false);
  const bookmarks = useBrowserBookmarks(state.url, state.title);
  const refreshBookmarks = bookmarks.refresh;
  const [observationStatus, setObservationStatus] = useState<BrowserObservationStatus>({
    enabled: true,
    capturing: false,
    intervalMs: 10_000,
    lastCapturedAt: null,
    lastError: null,
  });
  const viewportInsetLeft = Math.max(0, Math.round(props.viewportInsets?.left ?? 0));
  const viewportInsetRight = Math.max(0, Math.round(props.viewportInsets?.right ?? 0));
  const viewportInsetBottom = Math.max(0, Math.round(props.viewportInsets?.bottom ?? 0));
  const viewportInsetTop = Math.max(0, Math.round(props.viewportInsets?.top ?? 0));
  viewportInsetsRef.current = { left: viewportInsetLeft, right: viewportInsetRight, top: viewportInsetTop, bottom: viewportInsetBottom };

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const consumeResponse = useCallback((response: IntegratedBrowserResponse) => {
    if (!response.success) {
      setLocalError(response.error || 'No se pudo completar la operacion.');
      return;
    }
    setLocalError(null);
    if (response.state) setState(response.state);
  }, []);

  /**
   * Traduce el rectangulo que devuelve el proceso principal, en coordenadas de
   * ventana, al sistema del contenedor del respaldo. Si la captura no lo trae
   * se cae al comportamiento anterior de ocupar el contenedor completo.
   */
  const adoptSnapshotBounds = useCallback((capture: IntegratedBrowserCaptureResponse) => {
    const element = viewportRef.current;
    const bounds = capture.captureBounds;
    if (!element || !bounds || bounds.width < 1 || bounds.height < 1) {
      setSnapshotStyle(null);
      return;
    }
    const rect = element.getBoundingClientRect();
    setSnapshotStyle({
      left: Math.round(bounds.x - rect.left),
      top: Math.round(bounds.y - rect.top),
      width: bounds.width,
      height: bounds.height,
    });
  }, []);

  const publishViewport = useCallback(async (force = false) => {
    const element = viewportRef.current;
    if (!element || !mountedRef.current) return;
    if (appDialogOpenRef.current) return;
    if ((managementTabRef.current || suggestionOverlayRef.current) && !force) return;
    const rect = element.getBoundingClientRect();
    const rootRect = rootRef.current?.getBoundingClientRect();
    if (rootRect) onContentTopChange?.(Math.max(0, Math.round(rect.top - rootRect.top)));
    if (!integratedBrowserService.isAvailable()) return;
    const insets = viewportInsetsRef.current;
    const width = Math.round(rect.width) - insets.left - insets.right;
    // El desplegable ocupa sólo la parte superior: la página sigue componiendo
    // cuadros debajo, sin una captura estática ni ocultación de WebContentsView.
    const insetY = Math.round(rect.top) + insets.top;
    const y = shellHomeRef.current ? insetY
      : Math.max(insetY, Math.ceil(suggestionsBottomRef.current ?? rect.top));
    const height = Math.round(rect.bottom) - y - Math.min(insets.bottom, Math.max(0, Math.round(rect.bottom) - y - 120));
    if (width < 160 || height < 120) return;
    const viewport = {
      x: Math.round(rect.left) + insets.left,
      y,
      width,
      height,
      homeInShell: true,
    };
    const key = `${viewport.x}:${viewport.y}:${viewport.width}:${viewport.height}`;
    if (!force && lastViewportRef.current === key) return;
    const revision = ++viewportRequestRef.current;
    lastViewportRef.current = key;
    let response: IntegratedBrowserResponse;
    try { response = await integratedBrowserService.setViewport(viewport); }
    catch (error) {
      if (revision === viewportRequestRef.current) {
        lastViewportRef.current = null;
        setLocalError(error instanceof Error ? error.message : String(error));
      }
      return;
    }
    if (revision !== viewportRequestRef.current) return;
    if (!response.success) lastViewportRef.current = null;
    // El acuse de geometría puede llegar después de una navegación o aviso.
    // Su instantánea no debe reemplazar el estado publicado por main.
    consumeResponse({ ...response, state: undefined });
  }, [consumeResponse, onContentTopChange]);

  // Los diálogos del renderer necesitan retirar la superficie web nativa,
  // que se compone por encima del DOM incluso cuando se usa la capa modal.
  useEffect(() => {
    if (!integratedBrowserService.isAvailable()) return;
    let active = true;
    let hidePending: Promise<unknown> = Promise.resolve();
    const sync = () => {
      const open = !!document.querySelector('dialog[data-native-browser-overlay][open], [data-native-browser-overlay="true"]');
      if (open === appDialogOpenRef.current) return;
      appDialogOpenRef.current = open;
      if (open) hidePending = integratedBrowserService.hide(true).catch(() => undefined);
      else void hidePending.then(() => {
        if (active && !appDialogOpenRef.current && !managementTabRef.current && !suggestionOverlayRef.current) void publishViewport(true);
      });
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'data-native-browser-overlay'] });
    sync();
    return () => { active = false; observer.disconnect(); appDialogOpenRef.current = false; };
  }, [publishViewport]);

  const showShellHome = isBrowserHomeUrl(state.url) && state.viewMode === 'single' && !state.isFullscreen;
  useLayoutEffect(() => {
    if (shellHomeRef.current === showShellHome) return;
    shellHomeRef.current = showShellHome;
    void publishViewport();
  }, [showShellHome, publishViewport]);

  const handleSuggestionsBoundsChange = useCallback((bottom: number | null) => {
    const next = bottom !== null && Number.isFinite(bottom) ? bottom : null;
    if (suggestionsBottomRef.current === next) return;
    suggestionsBottomRef.current = next;
    void publishViewport();
  }, [publishViewport]);

  const handleSuggestionsVisibilityChange = useCallback(async (visible: boolean) => {
    if (!integratedBrowserService.isAvailable()) return;
    if (shellHomeRef.current && isBrowserHomeUrl(currentUrlRef.current)
      && !suggestionOverlayRef.current && !suggestionOpenPromiseRef.current) return;

    if (!visible) {
      const requestId = ++suggestionOverlayRequestIdRef.current;
      const wasVisible = suggestionOverlayRef.current;
      const pendingOpen = suggestionOpenPromiseRef.current;
      suggestionOverlayRef.current = false;

      if (!wasVisible) {
        setSuggestionSnapshot(null);
        if (pendingOpen) await pendingOpen;
        if (suggestionRestorePromiseRef.current) await suggestionRestorePromiseRef.current;
        return;
      }
      if (managementTabRef.current) {
        setSuggestionSnapshot(null);
        return;
      }

      const restorePromise = (async () => {
        if (pendingOpen) await pendingOpen;
        if (requestId !== suggestionOverlayRequestIdRef.current || managementTabRef.current) {
          setSuggestionSnapshot(null);
          return;
        }
        await publishViewport(true);
        // La vista nativa vuelve a componer un cuadro despues de recibir el
        // viewport. Retirar el respaldo antes deja el area en blanco y produce
        // el parpadeo visible al cerrar la barra o al navegar.
        await waitForNextPaint();
        if (requestId !== suggestionOverlayRequestIdRef.current) return;
        setSuggestionSnapshot(null);
      })();
      suggestionRestorePromiseRef.current = restorePromise;
      try {
        await restorePromise;
      } finally {
        if (suggestionRestorePromiseRef.current === restorePromise) suggestionRestorePromiseRef.current = null;
      }
      return;
    }

    if (managementTabRef.current || suggestionOverlayRef.current) return;
    const requestId = ++suggestionOverlayRequestIdRef.current;
    if (suggestionRestorePromiseRef.current) await suggestionRestorePromiseRef.current;
    if (requestId !== suggestionOverlayRequestIdRef.current || managementTabRef.current || suggestionOverlayRef.current) return;

    suggestionOverlayRef.current = true;
    const openPromise = (async () => {
      try {
        try {
          const capture = await integratedBrowserService.captureVisible();
          if (requestId !== suggestionOverlayRequestIdRef.current || !suggestionOverlayRef.current) return;
          adoptSnapshotBounds(capture);
          setSuggestionSnapshot(capture.success && capture.screenshot ? capture.screenshot : null);
        } catch {
          if (requestId !== suggestionOverlayRequestIdRef.current || !suggestionOverlayRef.current) return;
          setSuggestionSnapshot(null);
        }

        // Ocultar la vista nativa antes de que el respaldo este pintado deja el
        // area en blanco durante uno o dos cuadros.
        await waitForNextPaint();
        if (requestId !== suggestionOverlayRequestIdRef.current || !suggestionOverlayRef.current) {
          if (!managementTabRef.current) await publishViewport(true);
          return;
        }

        const hidden = await integratedBrowserService.hide(true);
        if (requestId !== suggestionOverlayRequestIdRef.current || !suggestionOverlayRef.current) {
          if (!managementTabRef.current) await publishViewport(true);
          return;
        }
        if (!hidden.success) {
          suggestionOverlayRef.current = false;
          setSuggestionSnapshot(null);
          consumeResponse(hidden);
          return;
        }
        setLocalError(null);
      } catch (error) {
        if (requestId !== suggestionOverlayRequestIdRef.current) {
          if (!managementTabRef.current) await publishViewport(true);
          return;
        }
        suggestionOverlayRef.current = false;
        setSuggestionSnapshot(null);
        setLocalError(error instanceof Error ? error.message : String(error));
      }
    })();
    suggestionOpenPromiseRef.current = openPromise;
    try {
      await openPromise;
    } finally {
      if (suggestionOpenPromiseRef.current === openPromise) suggestionOpenPromiseRef.current = null;
    }
  }, [consumeResponse, publishViewport]);

  const handleToolsMenuOpenChange = useCallback((open: boolean) => {
    setToolsMenuOpen(open);
    void handleSuggestionsVisibilityChange(open);
  }, [handleSuggestionsVisibilityChange]);

  const handleAppGridOpenChange = useCallback((open: boolean) => {
    setAppGridOpen(open);
    void handleSuggestionsVisibilityChange(open);
  }, [handleSuggestionsVisibilityChange]);

  const refreshToolbarExtensions = useCallback(async () => {
    if (!integratedBrowserService.isAvailable()) return;
    const requestId = ++extensionRequestIdRef.current;
    try {
      const response = await integratedBrowserService.listExtensions();
      if (requestId === extensionRequestIdRef.current && response.success) setToolbarExtensions(response.extensions ?? []);
    } catch {
      // El gestor completo conserva el error y el reintento; la barra no bloquea la navegación.
    }
  }, []);

  const closeManagement = useCallback(async () => {
    const closedTab = managementTabRef.current;
    if (closedTab === 'bookmarks') void refreshBookmarks();
    managementTabRef.current = null;
    setManagementTab(null);
    if (shellHomeRef.current && isBrowserHomeUrl(currentUrlRef.current)) {
      setManagementSnapshot(null);
      await publishViewport(true);
      if (closedTab === 'extensions') await refreshToolbarExtensions();
      return;
    }
    await waitForNextPaint();
    await publishViewport(true);
    // El respaldo se retira solo cuando la vista nativa ya volvio a pintar.
    await waitForNextPaint();
    if (!managementTabRef.current) setManagementSnapshot(null);
    if (closedTab === 'extensions') await refreshToolbarExtensions();
  }, [publishViewport, refreshToolbarExtensions, refreshBookmarks]);

  const toggleManagement = useCallback(async (tab: BrowserManagementTab) => {
    await handleSuggestionsVisibilityChange(false);
    if (!mountedRef.current) return;
    if (managementTabRef.current === tab) {
      await closeManagement();
      return;
    }
    if (managementTabRef.current) {
      managementTabRef.current = tab;
      setManagementTab(tab);
      return;
    }
    if (shellHomeRef.current && isBrowserHomeUrl(currentUrlRef.current)) {
      managementTabRef.current = tab;
      setManagementSnapshot(null);
      setManagementTab(tab);
      return;
    }
    try {
      const capture = await integratedBrowserService.captureVisible();
      if (!mountedRef.current) return;
      if (capture.success && capture.screenshot) {
        adoptSnapshotBounds(capture);
        setManagementSnapshot(capture.screenshot);
      }
    } catch {
      setManagementSnapshot(null);
    }
    managementTabRef.current = tab;
    try {
      await waitForNextPaint();
      if (!mountedRef.current) return;
      const hidden = await integratedBrowserService.hide(true);
      if (!hidden.success) {
        managementTabRef.current = null;
        setManagementSnapshot(null);
        consumeResponse(hidden);
        return;
      }
      setManagementTab(tab);
    } catch (error) {
      managementTabRef.current = null;
      setManagementSnapshot(null);
      setLocalError(error instanceof Error ? error.message : String(error));
    }
  }, [closeManagement, consumeResponse, handleSuggestionsVisibilityChange]);

  const fillCredentialFromManagement = useCallback(async (id: string) => {
    await closeManagement();
    const response = await integratedBrowserService.fillCredential(id);
    consumeResponse(response);
    return response;
  }, [closeManagement, consumeResponse]);

  const closeReadingMode = useCallback(async () => {
    const reading = readingModeRef.current;
    readingModeRef.current = null;
    setReadingContent(null);
    if (!reading) return;
    await integratedBrowserService.closeReadingMode({ readingId: reading.readingId }).catch(() => undefined);
  }, []);

  const openReadingMode = useCallback(async (request: Partial<BrowserReadingModeRequest> = {}) => {
    if (!integratedBrowserService.isAvailable()) return;
    if (readingModeRef.current) await closeReadingMode();
    try {
      const response = await integratedBrowserService.prepareReadingMode({
        sourceUrl: request.url || currentUrlRef.current,
        selection: request.selection || undefined,
      });
      if (!response.success || !response.reading) throw new Error(response.error || 'No se pudo abrir el modo lectura.');
      readingModeRef.current = response.reading;
      setReadingContent(response.reading);
      setLocalError(null);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error));
    }
  }, [closeReadingMode]);

  useEffect(() => {
    if (!integratedBrowserService.isAvailable()) {
      setLocalError('El navegador integrado solo esta disponible en la aplicacion de escritorio.');
      return undefined;
    }

    let canceled = false;
    let agentViewportFrame: number | null = null;
    const unsubscribe = integratedBrowserService.subscribe({
      onStateChanged: (nextState) => {
        if (viewportProfileRef.current !== null && viewportProfileRef.current !== nextState.profileRevision) {
          lastViewportRef.current = null;
          viewportRequestRef.current += 1;
          addressEditingRef.current = false;
        }
        viewportProfileRef.current = nextState.profileRevision ?? null;
        if (!nextState.isVisible) lastViewportRef.current = null;
        currentUrlRef.current = nextState.url;
        setState(nextState);
        if (!addressEditingRef.current) setAddress(browserAddressValue(nextState.url));
        const reading = readingModeRef.current;
        if (reading && nextState.url !== reading.url) void closeReadingMode();
      },
      onReadingModeRequested: (request) => { void openReadingMode(request); },
      onOpenRequested: () => {
        if (agentViewportFrame !== null) cancelAnimationFrame(agentViewportFrame);
        agentViewportFrame = requestAnimationFrame(() => {
          agentViewportFrame = null;
          if (!canceled) void publishViewport(true);
        });
      },
    });
    let resizeFrame: number | null = null;
    const syncViewport = () => {
      if (resizeFrame !== null) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = null;
        if (!canceled) void publishViewport();
      });
    };
    const observer = new ResizeObserver(syncViewport);
    if (viewportRef.current) observer.observe(viewportRef.current);
    const handleWindowResize = syncViewport;
    window.addEventListener('resize', handleWindowResize);

    void (async () => {
      try {
        const response = await integratedBrowserService.open(undefined, { waitForLoad: false });
        if (canceled) return;
        consumeResponse(response);
        if (response.state?.url) currentUrlRef.current = response.state.url;
        if (!addressEditingRef.current && response.state?.url) setAddress(browserAddressValue(response.state.url));
        await publishViewport();
        const observation = await integratedBrowserService.getObservation(false);
        if (!canceled && observation.observationStatus) setObservationStatus(observation.observationStatus);
      } catch (error) {
        if (!canceled) setLocalError(error instanceof Error ? error.message : String(error));
      }
    })();

    return () => {
      canceled = true;
      if (agentViewportFrame !== null) cancelAnimationFrame(agentViewportFrame);
      if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
      lastViewportRef.current = null;
      viewportRequestRef.current += 1;
      extensionRequestIdRef.current += 1;
      suggestionOverlayRequestIdRef.current += 1;
      suggestionOverlayRef.current = false;
      observer.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      unsubscribe();
      const reading = readingModeRef.current;
      readingModeRef.current = null;
      if (reading) void integratedBrowserService.closeReadingMode({ readingId: reading.readingId }).catch(() => undefined);
      void integratedBrowserService.hide().catch(() => undefined);
    };
  }, [closeReadingMode, consumeResponse, openReadingMode, publishViewport]);

  useEffect(() => {
    void publishViewport();
  }, [publishViewport, viewportInsetLeft, viewportInsetRight, viewportInsetTop, viewportInsetBottom]);

  useEffect(() => {
    if (utilityBarVisible) void refreshToolbarExtensions();
  }, [refreshToolbarExtensions, utilityBarVisible]);

  const run = useCallback(async (operation: () => Promise<IntegratedBrowserResponse>) => {
    try {
      consumeResponse(await operation());
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error));
    }
  }, [consumeResponse]);

  const navigateFromHome = useCallback((target: string) => {
    void run(() => integratedBrowserService.navigate(target, { waitForLoad: false }));
  }, [run]);

  const closeFind = useCallback(() => {
    setFindVisible(false);
    void run(integratedBrowserService.stopFindInPage);
  }, [run]);

  const savePdf = useCallback(() => {
    void (async () => {
      try {
        const response = await integratedBrowserService.savePageAsPdf();
        consumeResponse(response);
        if (response.success && !response.canceled) setNotice(`PDF guardado: ${response.filename || 'documento.pdf'}`);
      } catch (error) {
        setLocalError(error instanceof Error ? error.message : String(error));
      }
    })();
  }, [consumeResponse]);

  useEffect(() => {
    if (!findVisible) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') closeFind(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [closeFind, findVisible]);

  const navigate = (target: string) => void run(() => integratedBrowserService.navigate(target, { waitForLoad: false }));

  const toggleUtilityBar = () => {
    setUtilityBarVisible((visible) => {
      const next = !visible;
      try { localStorage.setItem(scopedPreferenceKey(UTILITY_BAR_STORAGE_KEY), String(next)); } catch { /* preferencia no persistible */ }
      return next;
    });
  };

  const toggleObservation = () => {
    void (async () => {
      try {
        const response = await integratedBrowserService.setObservationEnabled(!observationStatus.enabled);
        consumeResponse(response);
        if (response.observationStatus) setObservationStatus(response.observationStatus);
      } catch (error) {
        setLocalError(error instanceof Error ? error.message : String(error));
      }
    })();
  };

  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
  const networkFailure = !state.isLoading && activeTab?.navigationSafety?.action !== 'block'
    ? identifyBrowserNetworkFailure(state.error) : null;
  const showShellNetworkError = Boolean(networkFailure && activeTab && !activeTab.isDetached
    && state.viewMode === 'single' && !state.isFullscreen);
  const operationError = localError || (!networkFailure ? state.error : null) || bookmarks.error;

  useBrowserCommands({
    rootRef,
    state,
    run,
    actions: {
      openFind: () => setFindVisible(true),
      focusAddress: () => addressInputRef.current?.focus(),
      toggleManagement: (tab) => void toggleManagement(tab),
      toggleBookmarksBar: toggleUtilityBar,
      toggleBookmark: () => void bookmarks.toggleCurrent(),
      editTabGroup: setGroupEditorTabId,
    },
  });
  const showTabContextMenu = (tabId: string) => void run(() => integratedBrowserService.showTabContextMenu(tabId));
  const toggleTabMuted = (tabId: string, muted: boolean) => void run(() => integratedBrowserService.setMuted(muted, tabId));
  const platform = rendererShortcutPlatform();
  const shortcut = (command: BrowserShortcutCommand) => browserShortcutLabel(command, platform);

  return (
    <section ref={rootRef} className="relative flex h-full min-h-0 flex-1 flex-col bg-background dark:bg-background-dark" aria-label="Navegador integrado">
      <BrowserTabStrip
        hideTabs={state.tabLayout === 'vertical'}
        groups={state.groups ?? []}
        tabs={state.tabs}
        activeTabId={state.activeTabId}
        secondaryTabId={state.secondaryTabId}
        viewMode={state.viewMode}
        onActivateTab={(tabId) => void run(() => integratedBrowserService.activateTab(tabId))}
        onCloseTab={(tabId) => void run(() => integratedBrowserService.closeTab(tabId))}
        onCreateTab={() => void run(() => integratedBrowserService.createTab(undefined, { waitForLoad: false }))}
        onSetViewMode={(mode, secId) => void run(() => integratedBrowserService.setViewMode(mode, secId))}
        activeTab={activeTab}
        onReattachTab={(tabId) => void run(() => integratedBrowserService.reattachTab(tabId))}
        onDetachTab={(tabId) => void run(() => integratedBrowserService.detachTab(tabId))}
        maximized={props.maximized}
        onToggleMaximize={props.onToggleMaximize}
        onCloseBrowser={props.onClose}
        onTabContextMenu={showTabContextMenu}
        onToggleTabMuted={toggleTabMuted}
      />
      <header
        className="relative z-50 flex flex-col gap-2 border-b border-gray-200/80 bg-white/95 px-3 py-2 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1117]/95"
        data-testid="integrated-browser-toolbar"
      >
        {state.restoreAvailable && (
          <div className="flex items-center gap-3 rounded-xl border border-accent/20 bg-accent/[0.06] px-3 py-2 text-xs text-primary dark:text-white/85" role="status">
            <span className="min-w-0 flex-1">Hay una sesión anterior con {state.restoreAvailable.tabCount} pestaña{state.restoreAvailable.tabCount === 1 ? '' : 's'}.</span>
            <button type="button" className="soflia-browser-button soflia-browser-button--primary min-h-8 px-3" onClick={() => void run(integratedBrowserService.restorePreviousSession)}>Restaurar</button>
            <button type="button" className="soflia-browser-button min-h-8 px-3" onClick={() => void run(integratedBrowserService.discardPreviousSession)}>Descartar</button>
          </div>
        )}
        <div className="flex min-w-0 items-start gap-2">
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-gray-200/80 bg-gray-50/80 p-1 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.03]">
            <BrowserIconButton glyph="back" label="Atras" disabled={!state.canGoBack} onClick={() => void run(integratedBrowserService.goBack)}>
              <path d="M15 18l-6-6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </BrowserIconButton>
            <BrowserIconButton glyph="arrow" label="Adelante" disabled={!state.canGoForward} onClick={() => void run(integratedBrowserService.goForward)}>
              <path d="M9 18l6-6-6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </BrowserIconButton>
            <BrowserIconButton
              glyph={state.isLoading ? 'close' : 'refresh'}
              label={state.isLoading ? 'Detener carga' : 'Recargar'}
              onClick={() => void run(state.isLoading ? integratedBrowserService.stop : integratedBrowserService.reload)}
            >
              {state.isLoading ? (
                <rect x="7" y="7" width="10" height="10" rx="1.5" strokeWidth="2" />
              ) : (
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </BrowserIconButton>
          </div>
          <BrowserAddressBar
            key={state.profileRevision ?? 0}
            address={address}
            currentUrl={state.url}
            onAddressChange={setAddress}
            onEditingChange={(editing) => { addressEditingRef.current = editing; }}
            inputRef={addressInputRef}
            onNavigate={navigate}
            onSuggestionsVisibilityChange={handleSuggestionsVisibilityChange}
            onSuggestionsBoundsChange={handleSuggestionsBoundsChange}
          />
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-gray-200/80 bg-gray-50/80 p-1 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.03]">
            <BrowserAppGridMenu
              open={appGridOpen}
              onOpenChange={handleAppGridOpenChange}
              onNavigate={navigate}
              favorites={bookmarks.favorites}
            />
            <BrowserBookmarkToggle bookmarks={bookmarks} />
            <BrowserSaveToProject title={state.title} url={state.url} projectTarget={props.projectTarget} />
            <BrowserExtensionsBar extensions={toolbarExtensions} onOpenExtensions={() => void toggleManagement('extensions')} />
            <BrowserIconButton
              label={observationStatus.enabled ? 'Pausar percepción de SofLIA' : 'Activar percepción de SofLIA'}
              active={observationStatus.enabled}
              onClick={toggleObservation}
            >
              {observationStatus.enabled ? (
                <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2z" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" /><line x1="3" y1="3" x2="21" y2="21" strokeWidth="1.8" strokeLinecap="round" /></>
              )}
            </BrowserIconButton>
            <BrowserIconButton
              glyph="files"
              label={readingContent ? 'Cerrar modo lectura' : 'Abrir modo lectura'}
              active={Boolean(readingContent)}
              disabled={!state.activeTabId || state.url === 'about:blank' || isBrowserHomeUrl(state.url)}
              onClick={() => { void (readingContent ? closeReadingMode() : openReadingMode()); }}
            >
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </BrowserIconButton>
            <BrowserToolsMenu
              open={toolsMenuOpen}
              onOpenChange={handleToolsMenuOpenChange}
              zoom={{
                afterSection: 1,
                percent: Math.round((activeTab?.zoomFactor ?? 1) * 100),
                zoomInShortcut: shortcut('zoom-in'),
                zoomOutShortcut: shortcut('zoom-out'),
                fullscreen: state.isFullscreen,
                onZoomIn: () => void run(() => integratedBrowserService.setZoom('in')),
                onZoomOut: () => void run(() => integratedBrowserService.setZoom('out')),
                onToggleFullscreen: () => void run(integratedBrowserService.toggleFullscreen),
              }}
              sections={[
                [
                  { id: 'ecosystem-connect', label: 'Usar mi cuenta de Soflia Hub', icon: <HubGlyph name="identity" size={18} />, onSelect: () => void run(integratedBrowserService.reconnectEcosystemSession) },
                  { id: 'new-tab', label: 'Nueva pestaña', shortcut: shortcut('new-tab'), icon: <HubGlyph name="plus" size={18} />, onSelect: () => void run(() => integratedBrowserService.createTab(undefined, { waitForLoad: false })) },
                  { id: 'reopen-tab', label: 'Reabrir pestaña cerrada', shortcut: shortcut('reopen-tab'), icon: <HubGlyph name="history" size={18} />, onSelect: () => void run(integratedBrowserService.reopenClosedTab) },
                ],
                [
                  { id: 'history', label: 'Historial', shortcut: shortcut('history'), active: managementTab === 'history', icon: <HubGlyph name="history" size={18} />, onSelect: () => void toggleManagement('history') },
                  { id: 'downloads', label: 'Descargas', shortcut: shortcut('downloads'), active: managementTab === 'downloads', icon: <HubGlyph name="download" size={18} />, onSelect: () => void toggleManagement('downloads') },
                  { id: 'bookmarks', label: utilityBarVisible ? 'Ocultar barra de marcadores' : 'Mostrar barra de marcadores', shortcut: shortcut('bookmarks-bar'), active: utilityBarVisible, icon: <HubGlyph name="bookmark" size={18} />, onSelect: toggleUtilityBar },
                  { id: 'manage-bookmarks', label: 'Administrar marcadores', shortcut: shortcut('bookmark-manager'), active: managementTab === 'bookmarks', icon: <HubGlyph name="bookmark" size={18} />, onSelect: () => void toggleManagement('bookmarks') },
                  { id: 'credentials', label: 'Contraseñas', active: managementTab === 'credentials', icon: <HubGlyph name="lock" size={18} />, onSelect: () => void toggleManagement('credentials') },
                  { id: 'extensions', label: 'Extensiones', active: managementTab === 'extensions', icon: <HubGlyph name="summary" size={18} />, onSelect: () => void toggleManagement('extensions') },
                  { id: 'privacy', label: 'Borrar datos de navegación', shortcut: shortcut('clear-data'), active: managementTab === 'privacy', icon: <HubGlyph name="shield" size={18} />, onSelect: () => void toggleManagement('privacy') },
                ],
                [
                  { id: 'print', label: 'Imprimir', shortcut: shortcut('print'), icon: <HubGlyph name="files" size={18} />, onSelect: () => void run(integratedBrowserService.printPage) },
                  { id: 'pdf', label: 'Guardar como PDF', icon: <HubGlyph name="files" size={18} />, onSelect: savePdf },
                  { id: 'find', label: 'Buscar en la página', shortcut: shortcut('find'), active: findVisible, icon: <HubGlyph name="search" size={18} />, onSelect: () => setFindVisible(true) },
                ],
                [
                  { id: 'tab-layout', label: state.tabLayout === 'vertical' ? 'Pestañas horizontales' : 'Pestañas verticales', active: state.tabLayout === 'vertical', icon: <HubGlyph name="summary" size={18} />, onSelect: () => void run(() => integratedBrowserService.setTabLayout(state.tabLayout === 'vertical' ? 'horizontal' : 'vertical')) },
                  { id: 'agent-policy', label: 'Permisos de SofLIA', active: managementTab === 'agent', icon: <HubGlyph name="shield" size={18} />, onSelect: () => void toggleManagement('agent') },
                  { id: 'devtools', label: 'Herramientas para desarrolladores', shortcut: shortcut('devtools'), icon: <HubGlyph name="settings" size={18} />, onSelect: () => void run(integratedBrowserService.toggleDevTools) },
                  { id: 'support', label: 'Diagnóstico', active: managementTab === 'support', icon: <HubGlyph name="activity" size={18} />, onSelect: () => void toggleManagement('support') },
                ],
              ]}
            />
          </div>
        </div>
        {findVisible && (
          <BrowserFindBar
            result={activeTab?.find ?? null}
            onFind={(query, forward) => void run(() => integratedBrowserService.findInPage(query, forward))}
            onClose={closeFind}
          />
        )}
        {(utilityBarVisible || state.agentControlling || state.agentTask) && (
          <div className="flex flex-col gap-1.5">
            {state.agentTask && <BrowserAgentTaskControls task={state.agentTask} profileRevision={state.profileRevision} />}
            {state.agentControlling && !state.agentTask && (
              <div className="flex items-center gap-2 px-1 text-xs">
                <span className="h-2 w-2 shrink-0 rounded-full bg-accent animate-pulse" />
                <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-0.5 font-semibold text-accent">
                  SofLIA controla esta vista
                </span>
              </div>
            )}
            {utilityBarVisible && (
              <BrowserBookmarksBar bookmarks={bookmarks} onNavigate={navigate} />
            )}
          </div>
        )}
        <BrowserNavigationSafetyNotice verdict={activeTab?.navigationSafety} />
        <BrowserSensitiveHandoffNotice handoff={activeTab?.sensitiveHandoff} />
        {operationError && (
          <div role="alert" className="rounded-lg bg-danger/10 px-3 py-1.5 text-xs text-danger">
            {operationError}
          </div>
        )}
        {networkFailure && !showShellNetworkError && (
          <div role="alert" className="rounded-lg bg-danger/10 px-3 py-1.5 text-xs text-danger">
            {networkFailure.title}. <code>{networkFailure.code}</code>
          </div>
        )}
        {notice && !localError && !state.error && (
          <div role="status" className="rounded-lg bg-success/10 px-3 py-1.5 text-xs text-success" onAnimationEnd={() => setNotice(null)}>{notice}</div>
        )}
        {groupEditorTabId && state.tabs.some((tab) => tab.id === groupEditorTabId) && <BrowserGroupEditor
          key={groupEditorTabId} tabId={groupEditorTabId} groups={state.groups ?? []} onClose={() => setGroupEditorTabId(null)}
          onChanged={() => void run(integratedBrowserService.getState)} />}
      </header>
      {readingContent && (
        <BrowserReadingModePanel
          key={readingContent.readingId}
          content={readingContent}
          onClose={() => { void closeReadingMode(); }}
        />
      )}
      <div className="flex min-h-0 flex-1">
      {state.tabLayout === 'vertical' && <BrowserVerticalTabs tabs={state.tabs} groups={state.groups ?? []} activeTabId={state.activeTabId}
        onActivate={(id) => void run(() => integratedBrowserService.activateTab(id))}
        onClose={(id) => void run(() => integratedBrowserService.closeTab(id))}
        onReorder={(source, target) => void run(() => integratedBrowserService.reorderTabs(source, target))}
        onContextMenu={showTabContextMenu} onToggleMuted={toggleTabMuted} />}
      <div ref={viewportRef} className="relative z-0 min-h-0 min-w-0 flex-1 bg-white dark:bg-[#111820]" data-testid="integrated-browser-viewport">
        {(managementSnapshot ?? suggestionSnapshot) && (
          <div
            className="pointer-events-none absolute overflow-hidden bg-white dark:bg-[#111820]"
            data-testid="integrated-browser-snapshot"
            style={snapshotStyle ?? { inset: 0, left: viewportInsetLeft, right: viewportInsetRight, top: viewportInsetTop, bottom: viewportInsetBottom }}
          >
            <img
              src={managementSnapshot ?? suggestionSnapshot ?? ''}
              alt="Vista actual del navegador"
              className="h-full w-full object-fill object-top"
            />
          </div>
        )}
        {state.isLoading && !showShellHome && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-accent/15">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
          </div>
        )}
        <div role="status" className="sr-only">
          {state.isLoading && !showShellHome ? 'Cargando página…' : null}
        </div>
        {networkFailure && showShellNetworkError ? <div className="absolute overflow-y-auto" style={{ left: viewportInsetLeft, right: viewportInsetRight, top: viewportInsetTop, bottom: viewportInsetBottom }}>
          <BrowserNetworkErrorPage {...networkFailure}
            onRetry={() => navigate(state.url)}
            onEditAddress={() => { addressInputRef.current?.focus(); addressInputRef.current?.select(); }}
            onBack={state.canGoBack ? () => void run(integratedBrowserService.goBack) : undefined} />
        </div> : showShellHome ? <div className="absolute inset-y-0" style={{ left: viewportInsetLeft, right: viewportInsetRight, top: viewportInsetTop, bottom: viewportInsetBottom }}>
          <BrowserHomePage key={state.activeTabId ?? 'initial-home'} onNavigate={navigateFromHome} />
        </div> : null}
      </div>
      </div>
      {managementTab && (
        <BrowserManagementPanel
          key={state.profileRevision ?? 0}
          tab={managementTab}
          onTabChange={(tab) => { managementTabRef.current = tab; setManagementTab(tab); }}
          onClose={() => void closeManagement()}
          onFillCredential={fillCredentialFromManagement}
        />
      )}
    </section>
  );
}

function readStoredUtilityBarVisible(): boolean {
  try { return localStorage.getItem(scopedPreferenceKey(UTILITY_BAR_STORAGE_KEY)) !== 'false'; } catch { return true; }
}



function BrowserIconButton(props: {
  glyph?: HubGlyphName;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
      aria-pressed={props.active}
      className={`browser-glyph-action group relative grid h-8.5 w-8.5 shrink-0 place-items-center rounded-lg transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:scale-100 ${
        props.active
          ? 'bg-accent/15 text-accent shadow-xs shadow-accent/20 font-semibold'
          : props.danger
          ? 'text-gray-600 hover:bg-danger/10 hover:text-danger dark:text-white/70'
          : 'text-gray-600 hover:bg-white hover:text-accent hover:shadow-xs dark:text-white/70 dark:hover:bg-white/[0.1] dark:hover:text-accent'
      }`}
    >
      {props.glyph ? <HubGlyph name={props.glyph} size={20} /> : <IconGlyph className="h-5 w-5">{props.children}</IconGlyph>}
      {props.active && (
        <span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 animate-pulse rounded-full bg-emerald-400 ring-2 ring-white/90 dark:ring-[#0d1117]" />
      )}
    </button>
  );
}
