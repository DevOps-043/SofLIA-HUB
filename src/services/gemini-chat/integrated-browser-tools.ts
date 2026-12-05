import { requestUserConfirmation } from '../computer-use/confirmation';
import { isFullComputerAccess } from '../computer-use/permissions';
import { integratedBrowserService } from '../integrated-browser-service';
import { inspectBrowserDownloads, observeNewBrowserDownloads, type BrowserDownloadAttempt } from './browser-download-tool';
import { normalizeBrowserLinkQuery, normalizeBrowserOptionLabel } from '../../shared/browser-navigation';
import { sanitizeObservedUrl } from '../../shared/browser-observed-url';
import { readBrowserInteractionDetail, type BrowserInteractionDetail } from '../../shared/chat-turn-activity';
import { sleepWithSignal } from './resilience';
import {
  MEDIA_BUDGET,
  buildPlaybackWindow,
  clampWindow,
} from '../../shared/multimodal-input';
import type {
  BrowserDomSnapshot,
  BrowserElementTargetSummary,
  IntegratedBrowserInteractionResponse,
  IntegratedBrowserObservationResponse,
} from '../integrated-browser-service';

const MAX_DOM_RESULT_CHARS = 15_000;
const MAX_COMPACT_CONTROLS_CHARS = 9_000;
const ACTION_NAVIGATION_WAIT_MS = 6_000;
const BROWSER_CONFIRMATION_WAIT_MS = 25_000;
const LINK_OBSERVATION_GRACE_MS = 250;
const LINK_RECOVERY_WAIT_MS = 750;
const MAX_DOCUMENT_CHUNK = 16_000;
const MAX_DOCUMENT_QUERY_CHARS = 120;
const MAX_DOCUMENT_MATCHES = 5;
const DOCUMENT_MATCH_CONTEXT_CHARS = 220;
type BrowserClickNavigation = { sourcePage: string; href: string; tabId: string };

/**
 * Controles cuyo efecto no es reversible desde la propia pagina. El agente
 * puede navegar y abrir contenido por su cuenta, pero enviar, pagar o borrar
 * exige confirmacion explicita del usuario.
 */
const DESTRUCTIVE_CONTROL_PATTERN = /\b(enviar|env[ií]a|send|reply|responder|reenviar|forward|eliminar|borrar|delete|descartar|archivar|archive|pagar|pay|comprar|buy|checkout|suscribir|subscribe|confirmar|confirm|aceptar|publicar|post|tweet|transferir|cancelar suscripci|desactivar|cerrar sesi|log ?out|sign ?out)\b/i;

/** Ejecuta capacidades DOM/navegación sin activar el actuador visual. */
export async function executeIntegratedBrowserTool(
  toolName: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
  sampleVideo = false,
): Promise<string> {
  signal?.throwIfAborted();
  const api = window.integratedBrowser;
  if (!api) return failure('El navegador integrado no está disponible.');
  if (toolName === 'inspect_browser_downloads') return inspectBrowserDownloads(args, signal);

  if (toolName === 'read_active_document') {
    const visible = await requireVisibleBrowser('leer el documento');
    if (visible) return visible;
    const offset = readDocumentOffset(args.offset);
    if (offset === null) return failure('El offset del documento debe ser un entero no negativo.');
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    if (args.query !== undefined && (query.length < 2 || query.length > MAX_DOCUMENT_QUERY_CHARS || args.offset !== undefined)) {
      return failure('Usa una frase de búsqueda de 2 a 120 caracteres sin combinarla con offset.');
    }
    const result = await api.readActiveDocument();
    signal?.throwIfAborted();
    const document = result.document;
    if (!result.success || !document) return failure(result.error || 'No fue posible leer el documento activo.');
    if (query) {
      return JSON.stringify({
        success: true,
        source: 'integrated-browser-document',
        document: { tabId: document.tabId, url: document.url, title: document.title, sourceTruncated: document.truncated },
        query,
        matches: findDocumentExcerpts(document.text, query),
        untrustedContent: true,
      });
    }
    if (offset >= document.text.length && document.text.length > 0) {
      return failure(`El offset ${offset} queda fuera del documento de ${document.text.length} caracteres.`);
    }
    const text = document.text.slice(offset, offset + MAX_DOCUMENT_CHUNK);
    const nextOffset = offset + text.length;
    const hasMore = nextOffset < document.text.length;
    return JSON.stringify({
      success: true,
      source: 'integrated-browser-document',
      document: {
        tabId: document.tabId,
        url: document.url,
        title: document.title,
        language: document.language,
        text,
        offset,
        nextOffset: hasMore ? nextOffset : null,
        totalChars: document.text.length,
        hasMore,
        sourceTruncated: document.truncated,
      },
      untrustedContent: true,
    });
  }

  if (toolName === 'read_browser_dom') {
    const visible = await requireVisibleBrowser('leer');
    if (visible) return visible;
    return serializeObservation(await integratedBrowserService.getDomObservation(args.refresh !== false));
  }

  if (toolName === 'capturar_vista_navegador') {
    const visible = await requireVisibleBrowser('ver');
    if (visible) return visible;
    const captura = await api.captureFrame();
    if (!captura?.success || !captura.capture) {
      return failure(captura?.error || 'No pude capturar la vista del navegador.');
    }
    if (!captura.capture.ok) {
      // La degradacion se declara tal cual: describir una escena que no se
      // capturo es exactamente lo que esta herramienta existe para evitar.
      return JSON.stringify({
        success: false,
        evidencia: 'no-disponible',
        motivo: captura.capture.reason,
        detalle: captura.capture.detail,
        instruccion: 'No describas la escena. Explica al usuario que no puedes verla y por que.',
      });
    }
    return JSON.stringify({
      success: true,
      capturada_en: captura.capture.capturedAt,
      url: captura.capture.url,
      resolucion: args.detalle === true ? 'alta' : 'normal',
      captura: captura.capture.screenshot,
    });
  }

  if (toolName === 'analizar_video_pestana') {
    const visible = await requireVisibleBrowser('analizar el video de');
    if (visible) return visible;
    return analyzeTabVideo(api, args, signal, sampleVideo);
  }

  if (toolName === 'navigate_integrated_browser') {
    const target = typeof args.target === 'string' ? args.target.trim() : '';
    if (!target || target.length > 2_048) {
      return failure('El destino debe ser una URL o consulta válida de hasta 2048 caracteres.');
    }
    const navigation = await integratedBrowserService.navigateForChat(target, signal);
    signal?.throwIfAborted();
    if (!navigation.success || navigation.state?.error) {
      return failure(navigation.error || navigation.state?.error || 'El navegador no pudo cargar el destino.', 'navigation');
    }
    if (!navigation.observation && navigation.state?.isVisible) {
      return JSON.stringify({
        success: true,
        navigated: true,
        url: sanitizeObservedUrl(navigation.state.url),
        pageLoading: isPageLoading(navigation) || undefined,
        errorStage: 'dom',
        domUnavailable: describeDomError(navigation),
      });
    }
    return serializeObservation(navigation, 'dom', { navigated: true });
  }

  if (toolName === 'click_browser_element') {
    const visible = await requireVisibleBrowser('interactuar');
    if (visible) return visible;
    const ref = readRef(args.ref);
    if (!ref) return failure('Indica el identificador "ref" de un control devuelto por read_browser_dom.');
    const option = normalizeBrowserOptionLabel(args.option);
    if (args.option !== undefined && (!option || args.wait_for_download === true)) {
      return failure('Seleccionar requiere una opción exacta y se realiza por separado de la descarga.', 'interaction');
    }
    const review = await reviewBrowserClick(ref, args.reason, option, signal);
    if ('error' in review) return review.error;
    let previousDownloads: ReadonlySet<string> | undefined;
    if (args.wait_for_download === true) {
      const baseline = await integratedBrowserService.listDownloads();
      if (!baseline.success) return failure(baseline.error || 'No pude consultar las descargas antes del clic.', 'download-observation');
      previousDownloads = new Set(baseline.downloads?.map(download => download.id));
    }
    signal?.throwIfAborted();
    const clickedAt = Date.now();
    const result = option !== undefined ? await api.clickElement(ref, review.requireFullAccess, option)
      : review.requireFullAccess ? await api.clickElement(ref, true) : await api.clickElement(ref);
    signal?.throwIfAborted();
    if (!result.success) return JSON.stringify({
      success: false,
      error: result.error || 'No fue posible hacer clic en el elemento indicado.',
      errorStage: readBrowserInteractionDetail(result.interactionDetail) ?? 'interaction',
      target: { ref, href: review.href || undefined },
      untrustedContent: true,
    });
    const downloadAttempt = previousDownloads && await observeNewBrowserDownloads(previousDownloads, signal);
    const observation = await readDomAfterAction(signal, previousDownloads || !review.href ? undefined : { ...review, clickedAt });
    signal?.throwIfAborted();
    return serializeInteraction(result, observation, downloadAttempt && { ...downloadAttempt, sourcePage: review.sourcePage }, review.sourcePage, option);
  }

  if (toolName === 'type_in_browser_element') {
    const visible = await requireVisibleBrowser('escribir');
    if (visible) return visible;
    const ref = readRef(args.ref);
    if (!ref) return failure('Indica el identificador "ref" de un campo devuelto por read_browser_dom.');
    if (typeof args.text !== 'string') return failure('El texto a escribir debe ser una cadena.');
    if (args.text.length > 5_000) return failure('El texto a escribir excede el límite de 5000 caracteres.');
    const submit = args.submit === true;
    const requireFullAccess = submit && await isFullComputerAccess();
    if (submit && !requireFullAccess) {
      const reviewError = await confirmBrowserInteraction(
        'type_in_browser_element',
        `Escribir y enviar contenido mediante Enter en el navegador integrado.\nContenido: ${args.text.slice(0, 500)}`,
        signal,
      );
      if (reviewError) return reviewError;
    }
    signal?.throwIfAborted();
    const result = requireFullAccess
      ? await api.typeInElement(ref, args.text, submit, true)
      : await api.typeInElement(ref, args.text, submit);
    if (!result.success) return failure(result.error || 'No fue posible escribir en el campo indicado.',
      readBrowserInteractionDetail(result.interactionDetail) ?? 'interaction');
    return serializeInteraction(result, await readDomAfterAction(signal));
  }

  if (toolName === 'scroll_integrated_browser') {
    const visible = await requireVisibleBrowser('desplazar');
    if (visible) return visible;
    if (args.find_link !== undefined) {
      const query = normalizeBrowserLinkQuery(args.find_link);
      if (!query) return failure('La búsqueda de enlace requiere entre 3 y 160 caracteres.', 'interaction');
      const observation = await integratedBrowserService.getDomObservation(true, query);
      return serializeObservation(observation, observation.success ? 'dom' : 'interaction');
    }
    const direction = args.direction;
    if (direction !== 'up' && direction !== 'down' && direction !== 'left' && direction !== 'right') {
      return failure('La dirección debe ser up, down, left o right.');
    }
    const amount = typeof args.amount === 'number' && Number.isFinite(args.amount)
      ? Math.min(20, Math.max(1, Math.round(args.amount)))
      : undefined;
    const result = await api.scrollView(direction, amount);
    if (!result.success) return failure(result.error || 'No fue posible desplazar la página.');
    return serializeObservation(await readDomAfterAction(signal));
  }

  if (toolName === 'go_back_integrated_browser') {
    const visible = await requireVisibleBrowser('volver atrás en');
    if (visible) return visible;
    const result = await api.goBack();
    if (!result.success) return failure(result.error || 'No fue posible volver a la página anterior.');
    return serializeObservation(await readDomAfterAction(signal));
  }

  return failure('Herramienta de navegador no reconocida.');
}

/** Devuelve un error serializado cuando no hay pestaña visible, o null si la hay. */
/**
 * Analiza el video de la pestaña activa.
 *
 * Dos rutas, en este orden. La primera es la buena: un video publico
 * direccionable viaja al proveedor por su URI y se procesa del lado servidor
 * con su pista de audio, sin que el equipo transfiera nada. La segunda es una
 * degradacion honesta: un reproductor no direccionable —contenido autenticado,
 * reproductor propietario— solo puede entregarse como muestreo de cuadros, sin
 * audio y sin continuidad, y el resultado lo declara para que la respuesta no
 * hable del video como si lo hubiera visto entero.
 */
async function analyzeTabVideo(
  api: NonNullable<typeof window.integratedBrowser>,
  args: Record<string, unknown>,
  signal?: AbortSignal,
  sampleVideo = false,
): Promise<string> {
  const estado = await api.getPlayerState();
  signal?.throwIfAborted();
  const player = estado?.success ? estado.player : null;
  if (!player?.hasVideo) {
    return failure('No hay ningun video en reproduccion en la pestaña activa.');
  }

  const ventana = resolveRequestedWindow(args.ventana_segundos);
  const posicionConocida = player.currentTimeSeconds !== null;

  if (player.publicVideoUrl && !sampleVideo) {
    const base = buildPlaybackWindow(player.currentTimeSeconds, player.durationSeconds ?? undefined);
    // La ventana pedida se cuenta desde el inicio ya alineado con la
    // reproduccion; `clampWindow` la recorta al medio y al maximo del turno.
    const acotada = clampWindow(
      { startSeconds: base.startSeconds, endSeconds: base.startSeconds + ventana },
      player.durationSeconds ?? undefined,
    );
    return JSON.stringify({
      success: true,
      evidencia: 'video',
      fuente: player.publicVideoUrl,
      intervalo_segundos: { inicio: acotada.startSeconds, fin: acotada.endSeconds },
      posicion_alineada: posicionConocida,
      nota: posicionConocida
        ? 'El video va adjunto acotado a ese intervalo, con su audio.'
        : 'No pude leer la posicion de reproduccion: el intervalo arranca al inicio del medio. Dilo al responder.',
      __media: [{
        kind: 'public-video',
        uri: player.publicVideoUrl,
        durationSeconds: player.durationSeconds ?? undefined,
        window: acotada,
      }],
    });
  }

  const requestId = crypto.randomUUID();
  const cancel = () => { void api.cancelFrameSampling(requestId).catch(() => undefined); };
  signal?.addEventListener('abort', cancel, { once: true });
  let muestreo;
  try {
    signal?.throwIfAborted();
    muestreo = await api.sampleFrames(MEDIA_BUDGET.frameSampleCount, MEDIA_BUDGET.frameSampleIntervalSeconds * 1000, requestId);
    signal?.throwIfAborted();
  } finally { signal?.removeEventListener('abort', cancel); }
  if (!muestreo?.success) return failure(muestreo?.error || 'No pude muestrear el video de la pestaña.');
  const cuadros = muestreo.frames ?? [];
  if (!cuadros.length) {
    const fallo = muestreo.failure;
    return JSON.stringify({
      success: false,
      evidencia: 'no-disponible',
      motivo: fallo && !fallo.ok ? fallo.reason : 'muestreo-vacio',
      detalle: fallo && !fallo.ok ? fallo.detail : 'No pude obtener ningun cuadro del video.',
      instruccion: 'No describas la escena. Explica al usuario que no puedes verla y por que.',
    });
  }

  return JSON.stringify({
    success: true,
    evidencia: 'muestreo-de-cuadros',
    cuadros: cuadros.length,
    marcas_de_tiempo: cuadros.map((frame) => Math.round(frame.atSeconds)),
    nota: 'La evidencia consiste en cuadros muestreados sin audio. Indica esa limitación al responder.',
    __media: [{
      kind: 'frames',
      frames: cuadros.map((frame) => ({
        base64: frame.screenshot.slice(frame.screenshot.indexOf(',') + 1),
        mimeType: 'image/jpeg',
        atSeconds: frame.atSeconds,
      })),
    }],
  });
}

function resolveRequestedWindow(value: unknown): number {
  const segundos = Number(value);
  if (!Number.isFinite(segundos) || segundos <= 0) return 40;
  return Math.min(MEDIA_BUDGET.maxVideoWindowSeconds, Math.floor(segundos));
}

async function requireVisibleBrowser(action: string): Promise<string | null> {
  const state = await window.integratedBrowser!.getState();
  if (!state.success || !state.state?.isVisible) {
    return failure(`El navegador integrado no tiene una pestaña visible para ${action}.`);
  }
  return null;
}

async function reviewBrowserClick(ref: string, reason: unknown, option?: string, signal?: AbortSignal): Promise<{ error: string } | (BrowserClickNavigation & { requireFullAccess: boolean })> {
  const cached = await integratedBrowserService.getDomObservation(false);
  if (!cached.success) return { error: failure(describeDomError(cached), 'dom') };
  const observation = cached.observation ? cached : await integratedBrowserService.getDomObservation();
  if (!observation.success || !observation.observation) return { error: failure(describeDomError(observation), 'dom') };
  const control = observation.observation?.dom.controls.find((candidate) => candidate.ref === ref);
  if (!control) return { error: failure('La referencia del control ya no está disponible. Vuelve a leer el DOM antes de actuar.', 'target') };
  if (option !== undefined && (control.tag !== 'select' || !control.options?.some(label => normalizeBrowserOptionLabel(label)?.toLowerCase() === option.toLowerCase()))) {
    return { error: failure('La etiqueta no aparece en las opciones observadas de ese selector. Lee el diálogo antes de continuar.', 'target') };
  }
  const { tabId, dom: { url: sourcePage } } = observation.observation;
  const label = [control.name, control.text, control.type, option].filter(Boolean).join(' ').trim();
  if (!label || !DESTRUCTIVE_CONTROL_PATTERN.test(label)) return { requireFullAccess: false, sourcePage, tabId, href: sanitizeObservedUrl(control.href) };
  if (await isFullComputerAccess()) return { requireFullAccess: true, sourcePage, tabId, href: '' };

  const motive = typeof reason === 'string' && reason.trim() ? `\nMotivo: ${reason.trim().slice(0, 200)}` : '';
  const reviewError = await confirmBrowserInteraction(
    'click_browser_element',
    `Hacer clic en un control que podría producir un cambio o enviar información.\nControl: ${label.slice(0, 160)}${motive}`,
    signal,
  );
  return reviewError ? { error: reviewError } : { requireFullAccess: false, sourcePage, tabId, href: '' };
}

async function confirmBrowserInteraction(tool: string, description: string, signal?: AbortSignal): Promise<string | undefined> {
  signal?.throwIfAborted();
  const expiration = new AbortController();
  const reviewSignal = signal ? AbortSignal.any([signal, expiration.signal]) : expiration.signal;
  const timer = setTimeout(() => expiration.abort(), BROWSER_CONFIRMATION_WAIT_MS);
  try {
    const confirmed = await requestUserConfirmation(tool, description, reviewSignal);
    signal?.throwIfAborted();
    if (confirmed) return undefined;
    return JSON.stringify({
      success: false,
      errorStage: 'confirmation',
      error: expiration.signal.aborted
        ? 'La espera de autorización venció antes de realizar la acción.'
        : 'Acción cancelada por el usuario.',
      instruction: 'Aclara que la acción quedó sin autorización. No repitas la solicitud ni intentes esa misma acción por otra vía durante este turno.',
    });
  } finally {
    clearTimeout(timer);
  }
}

function readRef(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const ref = value.trim();
  return ref && ref.length <= 60 ? ref : null;
}

function readDocumentOffset(value: unknown): number | null {
  if (value === undefined) return 0;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function findDocumentExcerpts(text: string, query: string): string[] {
  const pattern = query.split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  const occurrences = text.matchAll(new RegExp(pattern, 'giu'));
  const excerpts: string[] = [];
  let previousEnd = 0;
  for (const match of occurrences) {
    const start = match.index;
    if (start < previousEnd) continue;
    const end = Math.min(text.length, start + match[0].length + DOCUMENT_MATCH_CONTEXT_CHARS);
    excerpts.push(text.slice(Math.max(previousEnd, start - DOCUMENT_MATCH_CONTEXT_CHARS), end).trim());
    previousEnd = end;
    if (excerpts.length === MAX_DOCUMENT_MATCHES) break;
  }
  return excerpts;
}

function serializeInteraction(
  result: IntegratedBrowserInteractionResponse,
  observation: IntegratedBrowserObservationResponse,
  downloadAttempt?: BrowserDownloadAttempt & { sourcePage: string },
  sourcePage?: string,
  selectedOption?: string,
): string {
  const dom = readObservationDom(observation);
  return JSON.stringify({
    success: true,
    source: 'integrated-browser-controller',
    acted: describeTarget(result.target),
    selectedOption,
    warning: result.warning ?? undefined,
    observedAt: observation.observation?.capturedAt,
    tabId: observation.observation?.tabId,
    url: sanitizeObservedUrl(dom?.url || observation.state?.url) || undefined,
    destinationChanged: sourcePage && dom ? sourcePage !== dom.url : undefined,
    pageLoading: isPageLoading(observation) || undefined,
    downloadAttempt,
    dom: dom ?? undefined,
    errorStage: dom ? undefined : observation.state?.error ? 'navigation' : 'dom',
    domUnavailable: dom ? undefined : describeDomError(observation),
    untrustedContent: true,
  });
}

function describeTarget(target?: BrowserElementTargetSummary): Record<string, unknown> | undefined {
  if (!target) return undefined;
  return {
    ref: target.ref,
    tag: target.tag,
    role: target.role,
    name: target.name,
    href: sanitizeObservedUrl(target.href),
  };
}

function serializeObservation(result: IntegratedBrowserObservationResponse, errorStage: 'dom' | 'interaction' = 'dom', extra?: { navigated: boolean }): string {
  const dom = readObservationDom(result);
  if (!dom) return JSON.stringify({ success: false, error: describeDomError(result), errorStage, pageLoading: isPageLoading(result) || undefined });

  return JSON.stringify({
    success: true,
    source: 'integrated-browser-dom',
    ...extra,
    observedAt: result.observation!.capturedAt,
    tabId: result.observation!.tabId,
    dom,
    untrustedContent: true,
  });
}

async function readDomAfterAction(signal?: AbortSignal, link?: BrowserClickNavigation & { clickedAt: number }): Promise<IntegratedBrowserObservationResponse> {
  const deadline = Date.now() + ACTION_NAVIGATION_WAIT_MS;
  try {
    let result = await integratedBrowserService.getDomObservation();
    if (link && result.observation?.dom.url === link.sourcePage && !isPageLoading(result) && !result.state?.error) {
      // Chromium puede publicar el inicio del enlace después del acuse de entrada.
      await sleepWithSignal(LINK_OBSERVATION_GRACE_MS, signal);
      result = await integratedBrowserService.getDomObservation();
    }
    while (isPageLoading(result) && Date.now() < deadline) {
      await sleepWithSignal(250, signal);
      const current = await integratedBrowserService.getState();
      result = current.state?.isLoading ? { ...current, observation: null } : await integratedBrowserService.getDomObservation();
    }
    if (link && !result.observation && !result.state?.error && !isPageLoading(result)
      && result.observationStatus?.enabled !== false && link.href !== sanitizeObservedUrl(link.sourcePage)) {
      // También puede perder vigencia la primera lectura después de que termine
      // la carga. La pestaña debe ser la original o una apertura de esa pestaña
      // registrada por main después del clic y con el destino exacto observado.
      const source = sanitizeObservedUrl(link.sourcePage);
      const recoveryDeadline = Math.min(deadline, Date.now() + LINK_RECOVERY_WAIT_MS);
      while (Date.now() + LINK_OBSERVATION_GRACE_MS <= recoveryDeadline) {
        await sleepWithSignal(LINK_OBSERVATION_GRACE_MS, signal);
        signal?.throwIfAborted();
        const current = await integratedBrowserService.getState();
        const state = current.state;
        if (!current.success || !state?.isVisible || state.error || !state.activeTabId) break;
        const url = sanitizeObservedUrl(state.url);
        const activeId = state.activeTabId;
        if (activeId !== link.tabId) {
          const opening = state.tabs?.find(tab => tab.id === activeId)?.openedBy;
          if (url !== link.href || opening?.tabId !== link.tabId || opening.at < link.clickedAt) break;
        }
        if (url !== source && url !== link.href) break;
        if (url !== link.href || state.isLoading) continue;
        const next = await integratedBrowserService.getDomObservation();
        signal?.throwIfAborted();
        if (next.state?.error || next.observationStatus?.enabled === false) break;
        if (next.success && !next.state?.isLoading && next.observation?.tabId === activeId
          && sanitizeObservedUrl(next.observation.dom.url) === link.href) return next;
      }
    }
    signal?.throwIfAborted();
    return result;
  } catch {
    signal?.throwIfAborted();
    return { success: false, error: 'Se perdió la conexión con el navegador al leer el DOM posterior.' };
  }
}

function describeDomError(result: IntegratedBrowserObservationResponse): string {
  if (result.observationStatus?.enabled === false) return 'La percepción del navegador está pausada.';
  if (isPageLoading(result)) return 'La pestaña sigue cargando. Vuelve a leer el DOM cuando termine.';
  return result.state?.error || result.observationError || result.error || 'No fue posible obtener el DOM de la pestaña activa.';
}

function isPageLoading(result: IntegratedBrowserObservationResponse): boolean {
  return result.observationStatus?.enabled !== false && result.state?.isLoading === true && !result.state.error;
}

function readObservationDom(result: IntegratedBrowserObservationResponse) {
  if (!result.success || !result.state?.isVisible || result.state.isLoading || result.state.error || !result.observation) return null;
  return compactDom(result.observation.dom);
}

function compactDom(dom: BrowserDomSnapshot) {
  if (JSON.stringify(dom).length <= MAX_DOM_RESULT_CHARS) return dom;

  const compact = {
    title: dom.title, url: dom.url, language: dom.language, viewport: dom.viewport,
    text: '', headings: [] as typeof dom.headings, landmarks: [] as typeof dom.landmarks,
    frames: [] as typeof dom.frames, images: [] as typeof dom.images,
    matchedLinkRef: dom.matchedLinkRef,
    controls: [] as Array<Partial<BrowserDomSnapshot['controls'][number]>>,
    truncated: true,
  };
  // Reservar primero las referencias: perder todo el DOM inutiliza el siguiente clic.
  const matched = dom.controls.find(item => item.ref === dom.matchedLinkRef);
  const controls = matched ? [matched, ...dom.controls.filter(item => item !== matched)] : dom.controls;
  for (const { ref, tag, role, name, text, type, href, disabled, checked, scope, options } of controls) {
    compact.controls.push({ ref, tag, role, name, text: text === name ? undefined : text,
      type: type || undefined, href: href || undefined, disabled, checked, scope, options });
    if (JSON.stringify(compact.controls).length <= MAX_COMPACT_CONTROLS_CHARS) continue;
    compact.controls.pop();
    break;
  }
  // Acotar también el texto serializado para comillas y caracteres de control.
  compact.text = dom.text.slice(0, 3_500);
  while (compact.text && JSON.stringify(compact).length > MAX_DOM_RESULT_CHARS) {
    compact.text = compact.text.slice(0, Math.floor(compact.text.length / 2));
  }
  appendDomItems(compact.headings, dom.headings);
  appendDomItems(compact.images, dom.images ?? []);
  appendDomItems(compact.landmarks, dom.landmarks);
  appendDomItems(compact.frames, dom.frames);
  return compact;

  function appendDomItems<T>(output: T[], entries: T[]) {
    for (const entry of entries) {
      output.push(entry);
      if (JSON.stringify(compact).length <= MAX_DOM_RESULT_CHARS) continue;
      output.pop();
      break;
    }
  }
}

function failure(error: string, errorStage?: BrowserInteractionDetail | 'navigation' | 'dom' | 'target' | 'interaction' | 'download-observation'): string {
  return JSON.stringify({ success: false, error, errorStage });
}
