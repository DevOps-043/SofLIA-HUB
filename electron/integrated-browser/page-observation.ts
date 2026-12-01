import type { WebContents } from 'electron';
import { sanitizeObservedUrl } from '../../src/shared/browser-observed-url';
import { runInAgentWorld, type AgentWorldTarget } from './agent-world';
import { captureCdpDomSnapshot } from './cdp-dom-snapshot';
import {
  MAX_CONTROLS,
  MAX_FIELD_TEXT,
  MAX_FRAMES,
  MAX_HEADINGS,
  MAX_IMAGES,
  MAX_LANDMARKS,
  MAX_SCANNED_NODES,
  MAX_TEXT,
  MIN_IMAGE_BOX_PX,
  MIN_IMAGE_SIDE_PX,
  SNAPSHOT_BUDGET_MS,
  VIEWPORT_MARGIN_PX,
} from './dom-limits';
import type { BrowserDomControl, BrowserDomImage, BrowserDomSnapshot } from './types';

/**
 * Registro de elementos interactivos que el controlador determinista reutiliza.
 * Vive en el mundo aislado del agente (`agent-world.ts`), no en el global del
 * sitio, asi que la pagina no puede leerlo ni sustituirlo.
 */
export const BROWSER_REF_REGISTRY_KEY = '__sofliaBrowserRefs';

/**
 * Backend de lectura del DOM.
 *
 * - `script`: recorrido en JavaScript dentro de la pagina. Es el historico y
 *   sigue siendo el predeterminado. Corre en el hilo principal del renderer, lo
 *   que obliga al presupuesto de {@link SNAPSHOT_BUDGET_MS} y al tope de nodos.
 * - `cdp`: `DOMSnapshot.captureSnapshot`, resuelto por Blink en C++. No compite
 *   con el hilo del renderer, por lo que no necesita presupuesto ni tope, y
 *   devuelve los marcos del mismo proceso en la misma llamada.
 *
 * El backend CDP se habilita con `SOFLIA_BROWSER_CDP_DOM=1`. Ante cualquier
 * fallo se cae al recorrido en script: una lectura acotada es mejor que ninguna.
 */
export type BrowserDomBackend = 'script' | 'cdp';

export function preferredDomBackend(): BrowserDomBackend {
  return process.env.SOFLIA_BROWSER_CDP_DOM === '1' ? 'cdp' : 'script';
}

type RawSnapshot = {
  title?: unknown;
  url?: unknown;
  language?: unknown;
  text?: unknown;
  headings?: unknown[];
  landmarks?: unknown[];
  controls?: unknown[];
  images?: unknown[];
  frames?: unknown[];
  viewport?: Record<string, unknown>;
  truncated?: unknown;
  matchedLinkRef?: unknown;
};

export interface CollectDomOptions {
  /** Fuerza un backend concreto. Sin valor se usa {@link preferredDomBackend}. */
  backend?: BrowserDomBackend;
  findLink?: string;
}

export async function collectIntegratedBrowserDom(
  contents: WebContents,
  options: CollectDomOptions = {},
): Promise<BrowserDomSnapshot> {
  if (options.findLink) return collectDomViaScript(contents, options.findLink);
  const backend = options.backend ?? preferredDomBackend();
  if (backend === 'cdp') {
    const viaCdp = await captureCdpDomSnapshot(contents).catch(() => null);
    if (viaCdp && !viaCdp.controls.some(control => control.tag === 'select')) return viaCdp;
  }
  return collectDomViaScript(contents);
}

/**
 * Recorrido historico dentro de la pagina. Se mantiene expuesto porque es el
 * respaldo del backend CDP y el punto de comparacion de las pruebas.
 */
export async function collectDomViaScript(contents: WebContents, findLink?: string): Promise<BrowserDomSnapshot> {
  const raw = await runInAgentWorld(
    contents as unknown as AgentWorldTarget,
    `(${DOM_SNAPSHOT_SCRIPT})(${JSON.stringify(findLink ?? '')})`,
  ) as RawSnapshot;
  return normalizeSnapshot(raw);
}

function normalizeSnapshot(raw: RawSnapshot): BrowserDomSnapshot {
  const text = clean(raw?.text, MAX_TEXT);
  const controls = Array.isArray(raw?.controls)
    ? raw.controls.slice(0, MAX_CONTROLS).map(normalizeControl).filter((item): item is BrowserDomControl => item !== null)
    : [];
  return {
    title: clean(raw?.title, 300),
    url: sanitizeObservedUrl(raw?.url),
    language: clean(raw?.language, 40),
    text,
    headings: Array.isArray(raw?.headings) ? raw.headings.slice(0, MAX_HEADINGS).map((item) => {
      const value = asRecord(item);
      return {
        level: Number.isSafeInteger(value.level) ? Math.min(6, Math.max(1, Number(value.level))) : 1,
        text: clean(value.text, MAX_FIELD_TEXT),
        scope: clean(value.scope, 120),
      };
    }).filter((item) => item.text) : [],
    landmarks: Array.isArray(raw?.landmarks) ? raw.landmarks.slice(0, MAX_LANDMARKS).map((item) => {
      const value = asRecord(item);
      return { role: clean(value.role, 40), name: clean(value.name, MAX_FIELD_TEXT), scope: clean(value.scope, 120) };
    }).filter((item) => item.role || item.name) : [],
    controls,
    images: Array.isArray(raw?.images)
      ? raw.images.slice(0, MAX_IMAGES).map(normalizeImage).filter((item): item is BrowserDomImage => item !== null)
      : [],
    frames: Array.isArray(raw?.frames) ? raw.frames.slice(0, MAX_FRAMES).map((item) => {
      const value = asRecord(item);
      return { title: clean(value.title, MAX_FIELD_TEXT), url: sanitizeObservedUrl(value.url), accessible: value.accessible === true };
    }) : [],
    viewport: {
      width: finiteInt(raw?.viewport?.width),
      height: finiteInt(raw?.viewport?.height),
      scrollX: finiteInt(raw?.viewport?.scrollX),
      scrollY: finiteInt(raw?.viewport?.scrollY),
      documentWidth: finiteInt(raw?.viewport?.documentWidth),
      documentHeight: finiteInt(raw?.viewport?.documentHeight),
    },
    truncated: raw?.truncated === true || text.length >= MAX_TEXT || controls.length >= MAX_CONTROLS,
    matchedLinkRef: raw?.matchedLinkRef === null ? null : controls.find(control => control.ref === raw?.matchedLinkRef)?.ref,
  };
}

function normalizeImage(input: unknown): BrowserDomImage | null {
  const value = asRecord(input);
  const url = sanitizeImageUrl(value.url);
  if (!url) return null;
  return {
    url,
    alt: clean(value.alt, MAX_FIELD_TEXT),
    width: finiteInt(value.width),
    height: finiteInt(value.height),
  };
}

/**
 * A diferencia de `sanitizeObservedUrl`, conserva la query: en las URL de
 * imagen suele llevar el tamano o la firma, y quitarla devuelve un 403 o una
 * imagen distinta. Se descartan las credenciales y todo lo que no sea HTTP(S)
 * —`data:` y `blob:` no se pueden volver a pedir desde el proceso principal—.
 */
function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    url.username = '';
    url.password = '';
    url.hash = '';
    return url.toString().slice(0, 1_000);
  } catch {
    return '';
  }
}

function normalizeControl(input: unknown): BrowserDomControl | null {
  const value = asRecord(input);
  const rect = asRecord(value.rect);
  const ref = clean(value.ref, 60);
  if (!ref) return null;
  const tag = clean(value.tag, 30);
  const href = sanitizeObservedUrl(value.href);
  return {
    ref,
    tag,
    role: clean(value.role, 40),
    name: clean(value.name, MAX_FIELD_TEXT) || (tag === 'a'
      ? clean(value.text, MAX_FIELD_TEXT) || clean(href.split('/').pop(), MAX_FIELD_TEXT)
      : ''),
    text: clean(value.text, MAX_FIELD_TEXT),
    type: clean(value.type, 40).toLowerCase() === 'password' ? 'password-redacted' : clean(value.type, 40),
    href,
    disabled: value.disabled === true,
    checked: typeof value.checked === 'boolean' ? value.checked : null,
    ...(Array.isArray(value.options) ? { options: value.options.slice(0, 24).map(option => clean(option, 160)).filter(Boolean) } : {}),
    rect: {
      x: finiteInt(rect.x), y: finiteInt(rect.y),
      width: finiteInt(rect.width), height: finiteInt(rect.height),
    },
    scope: clean(value.scope, 120),
  };
}

function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/[\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function finiteInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

const DOM_SNAPSHOT_SCRIPT = `(findLink) => {
  const LIMITS = { text: ${MAX_TEXT}, headings: ${MAX_HEADINGS}, landmarks: ${MAX_LANDMARKS}, controls: ${MAX_CONTROLS}, images: ${MAX_IMAGES}, minImage: ${MIN_IMAGE_SIDE_PX}, minImageBox: ${MIN_IMAGE_BOX_PX}, frames: ${MAX_FRAMES}, scanned: ${MAX_SCANNED_NODES}, viewportMargin: ${VIEWPORT_MARGIN_PX} };
  const deadline = Date.now() + ${SNAPSHOT_BUDGET_MS};
  const registry = new Map();
  // Cada nodo conserva su clave, incluso si otro snapshot cambia su posición.
  const identities = window.__sofliaBrowserRefIdentities ??= {
    prefix: Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join(''),
    nodes: new WeakMap(), next: 0,
  };
  const clean = (value, max = ${MAX_FIELD_TEXT}) => String(value || '').replace(/[\\u0000-\\u001f\\u007f]+/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, max);
  const result = { title: clean(document.title, 300), url: location.href, language: clean(document.documentElement.lang, 40), text: '', headings: [], landmarks: [], controls: [], images: [], frames: [], viewport: { width: innerWidth, height: innerHeight, scrollX, scrollY, documentWidth: document.documentElement.scrollWidth, documentHeight: document.documentElement.scrollHeight }, truncated: false };
  const textParts = [];
  let textLength = 0;
  let textNodesScanned = 0;
  let elementsScanned = 0;
  let overlayControls = 0;
  let outOfBudget = false;
  const budgetExhausted = () => {
    if (outOfBudget) return true;
    if (Date.now() < deadline) return false;
    outOfBudget = true;
    result.truncated = true;
    return true;
  };
  const seen = new Set();
  const measurements = new WeakMap();
  const sensitive = (el) => el && (el.matches?.('input,textarea,select,[contenteditable="true"],[contenteditable=""]') || el.closest?.('input,textarea,select,[contenteditable="true"],[contenteditable=""]'));
  const measure = (el) => {
    if (el?.nodeType !== 1) return { visible: false, rect: { x: 0, y: 0, width: 0, height: 0 } };
    const cached = measurements.get(el);
    if (cached) return cached;
    const rect = el.getBoundingClientRect();
    const view = el.ownerDocument.defaultView || window;
    const insideViewport = rect.bottom >= -LIMITS.viewportMargin && rect.top <= view.innerHeight + LIMITS.viewportMargin && rect.right >= -LIMITS.viewportMargin && rect.left <= view.innerWidth + LIMITS.viewportMargin;
    if (!insideViewport || rect.width <= 1 || rect.height <= 1) {
      const measured = { visible: false, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } };
      measurements.set(el, measured);
      return measured;
    }
    // checkVisibility resuelve display/visibility/opacity en una sola llamada
    // nativa; getComputedStyle asignaba un objeto por elemento visitado.
    let isVisible;
    if (typeof el.checkVisibility === 'function') {
      isVisible = el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
    } else {
      const style = view.getComputedStyle(el);
      isVisible = style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || 1) > 0;
    }
    const measured = { visible: isVisible, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } };
    measurements.set(el, measured);
    return measured;
  };
  const visible = (el) => measure(el).visible;
  const label = (el, root) => {
    const aria = el.getAttribute('aria-label');
    if (aria) return clean(aria);
    const ids = (el.getAttribute('aria-labelledby') || '').split(/\\s+/).filter(Boolean);
    if (ids.length) return clean(ids.map((id) => document.getElementById(id)?.textContent || '').join(' '));
    if (el.id) {
      try { const own = (root.querySelector?.('label[for="' + CSS.escape(el.id) + '"]') || document.querySelector('label[for="' + CSS.escape(el.id) + '"]')); if (own) return clean(own.textContent); } catch {}
    }
    return clean(el.getAttribute('alt') || el.getAttribute('title') || el.getAttribute('placeholder') || '');
  };
  const scopeName = (scope, parent) => parent || (scope.host ? 'shadow:' + clean(scope.host.tagName.toLowerCase() + '#' + (scope.host.id || ''), 100) : 'document');
  const isHtmlTag = (el, tag) => el.localName === tag && el.namespaceURI === 'http://www.w3.org/1999/xhtml';
  const addControl = (el, scope, root) => {
    seen.add(el);
    const isField = sensitive(el);
    const type = isHtmlTag(el, 'input') ? clean(el.type, 40) : '';
    let ref = identities.nodes.get(el);
    if (!ref) {
      ref = 'dom-' + identities.prefix + '-' + (++identities.next);
      identities.nodes.set(el, ref);
    }
    registry.set(ref, el);
    const overlay = !!el.closest('dialog[open],[role="dialog"],[role="alertdialog"],[role="listbox"]');
    if (overlay) overlayControls++;
    const options = isHtmlTag(el, 'select') ? Array.from(el.options).slice(0, 48)
      .filter(option => !option.disabled && !option.hidden && !option.closest('optgroup[disabled],optgroup[hidden]'))
      .map(option => clean(option.label, 160)).filter(Boolean).slice(0, 24) : undefined;
    result.controls.push({
      ref, tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || '', name: label(el, root),
      text: isField || type === 'password' ? '' : clean(el.textContent), type,
      href: isHtmlTag(el, 'a') ? el.href : '', disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
      checked: typeof el.checked === 'boolean' ? el.checked : null,
      rect: measure(el).rect, scope: overlay ? 'dialog:' + scope : scope, ...(options ? { options } : {}),
    });
    return ref;
  };
  if (findLink) {
    result.matchedLinkRef = null;
    const query = clean(findLink).toLowerCase();
    const links = document.links;
    const limit = Math.min(links.length, LIMITS.scanned);
    if (links.length > limit) result.truncated = true;
    for (let i = 0; i < limit && !budgetExhausted(); i++) {
      const link = links[i];
      if (!isHtmlTag(link, 'a') || sensitive(link) || link.closest('[inert]') || link.getAttribute('aria-disabled') === 'true') continue;
      if (link.protocol !== 'https:' && link.protocol !== 'http:') continue;
      if (![link.host + link.pathname, label(link, document), clean(link.innerText)].some(value => value.toLowerCase().includes(query))) continue;
      if (!link.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !link.getClientRects().length) continue;
      link.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      result.viewport.scrollX = scrollX;
      result.viewport.scrollY = scrollY;
      if (visible(link)) result.matchedLinkRef = addControl(link, 'document', document);
      break;
    }
  }
  const walk = (root, scope = 'document', depth = 0) => {
    if (depth > 4) { result.truncated = true; return; }
    const owner = root.ownerDocument || root;
    const walker = owner.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode()) && textLength < LIMITS.text && textNodesScanned < LIMITS.scanned) {
      textNodesScanned++;
      if ((textNodesScanned & 63) === 0 && budgetExhausted()) break;
      const parent = node.parentElement;
      if (!parent || sensitive(parent) || parent.closest('script,style,noscript,template') || !visible(parent)) continue;
      const value = clean(node.textContent, 500);
      if (!value) continue;
      textParts.push(value); textLength += value.length + 1;
    }
    if (textNodesScanned >= LIMITS.scanned) result.truncated = true;
    const elementWalker = owner.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let el;
    while ((el = elementWalker.nextNode()) && elementsScanned < LIMITS.scanned) {
      elementsScanned++;
      if ((elementsScanned & 63) === 0 && budgetExhausted()) break;
      if (el.shadowRoot) walk(el.shadowRoot, scopeName(el.shadowRoot, scope), depth + 1);
      // Clasificar antes de medir: getBoundingClientRect y la resolucion de
      // estilo son el costo dominante y solo interesan en los nodos que de
      // verdad entran al snapshot.
      const tag = el.tagName.toLowerCase();
      const isHeading = /^h[1-6]$/.test(tag) && result.headings.length < LIMITS.headings;
      const explicitRole = el.getAttribute('role') || '';
      const landmarkRole = explicitRole || ({ main: 'main', nav: 'navigation', header: 'banner', footer: 'contentinfo', aside: 'complementary', form: 'form' }[tag] || '');
      const isLandmark = !!landmarkRole && /^(main|navigation|banner|contentinfo|complementary|form|search|region)$/.test(landmarkRole) && result.landmarks.length < LIMITS.landmarks;
      const isFrame = tag === 'iframe' || tag === 'frame';
      const isImage = tag === 'img' && result.images.length < LIMITS.images;
      const pendingControl = !seen.has(el)
        && el.matches('a[href],button,input,textarea,select,summary,[role="button"],[role="link"],[role="textbox"],[role="combobox"],[role="option"],[role="checkbox"],[role="radio"],[role="switch"],[role="tab"],[role^="menuitem"],[tabindex]:not([tabindex="-1"]),[contenteditable="true"],[contenteditable=""]')
        && (result.controls.length < LIMITS.controls || (overlayControls < 32 && el.closest('dialog[open],[role="dialog"],[role="alertdialog"],[role="listbox"]')));
      if (!isHeading && !isLandmark && !isFrame && !isImage && !pendingControl) continue;
      if (!visible(el)) continue;
      if (isImage) {
        // El tamano renderizado manda sobre el natural: una imagen enorme
        // servida en un recuadro de 40px sigue siendo un icono en esta pagina.
        const ancho = Math.round(el.naturalWidth || el.width || 0);
        const alto = Math.round(el.naturalHeight || el.height || 0);
        const caja = el.getBoundingClientRect();
        const util = Math.min(ancho, alto) >= LIMITS.minImage && Math.min(caja.width, caja.height) >= LIMITS.minImageBox;
        const origen = el.currentSrc || el.src || '';
        if (util && origen) result.images.push({ url: origen, alt: clean(el.alt, 180), width: ancho, height: alto });
      }
      if (isHeading) result.headings.push({ level: Number(tag[1]), text: clean(el.textContent), scope });
      if (isLandmark) result.landmarks.push({ role: landmarkRole, name: label(el, root), scope });
      if (isFrame) {
        if (result.frames.length >= LIMITS.frames) { result.truncated = true; continue; }
        let accessible = false;
        try { if (el.contentDocument) { accessible = true; walk(el.contentDocument, 'frame:' + clean(el.title || el.src || 'sin titulo', 100), depth + 1); } } catch {}
        result.frames.push({ title: clean(el.title), url: el.src || '', accessible });
      }
      if (pendingControl) addControl(el, scope, root);
    }
    if (elementsScanned >= LIMITS.scanned) result.truncated = true;
  };
  walk(document);
  const priority = item => item.ref === result.matchedLinkRef ? 2 : item.scope.startsWith('dialog:') ? 1 : 0;
  result.controls.sort((a, b) => priority(b) - priority(a));
  result.text = textParts.join(' ').slice(0, LIMITS.text);
  if (textLength >= LIMITS.text) result.truncated = true;
  // El registro permite que el controlador determinista vuelva a localizar el
  // mismo elemento sin depender de coordenadas que el scroll invalida.
  try { window['${BROWSER_REF_REGISTRY_KEY}'] = registry; } catch {}
  return result;
}`;
