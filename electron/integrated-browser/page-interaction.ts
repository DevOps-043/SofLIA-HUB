import type { WebContents } from 'electron';
import { runInAgentWorld, type AgentWorldTarget } from './agent-world';
import { CDP_REF_PREFIX } from './cdp-dom-snapshot';
import { withCdpSession } from './cdp-session';
import { BROWSER_REF_REGISTRY_KEY } from './page-observation';
import type { BrowserInteractionDetail } from '../../src/shared/chat-turn-activity';

/**
 * Resultado de localizar un control del ultimo snapshot dentro de la pagina.
 * El punto viene en pixeles CSS del viewport de la pestana, listo para
 * `sendInputEvent`.
 */
export type BrowserElementTarget = {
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
  /** true cuando otro elemento cubre el punto de impacto (banner, modal). */
  occluded: boolean;
};

export type BrowserElementFailureReason =
  | 'sin-registro'
  | 'referencia-vencida'
  | 'oculto'
  | 'fuera-de-vista'
  | 'marco-aislado'
  | 'opcion-no-disponible';

export type BrowserElementResolution =
  | { ok: true; target: BrowserElementTarget }
  | { ok: false; reason: BrowserElementFailureReason };

export class BrowserInteractionError extends Error {
  constructor(readonly detail: BrowserInteractionDetail, message: string) {
    super(message);
  }
}

const RESOLUTION_DETAILS: Record<BrowserElementFailureReason, BrowserInteractionDetail> = {
  'sin-registro': 'control-reference-expired',
  'referencia-vencida': 'control-reference-expired',
  oculto: 'control-not-visible',
  'fuera-de-vista': 'control-not-visible',
  'marco-aislado': 'control-isolated-frame',
  'opcion-no-disponible': 'option-unavailable',
};

const RESOLUTION_REASONS: Record<BrowserElementFailureReason, string> = {
  'sin-registro': 'La pagina cambio y ya no hay un mapa de elementos: vuelve a leer el DOM antes de interactuar.',
  'referencia-vencida': 'Ese elemento ya no existe en la pagina: vuelve a leer el DOM para obtener referencias vigentes.',
  oculto: 'El elemento existe pero no es visible en este momento.',
  'fuera-de-vista': 'El elemento no pudo colocarse dentro del area visible del navegador.',
  'marco-aislado': 'El elemento vive en un marco de otro origen y no se puede senalar su posicion real: pide al usuario que actue sobre el.',
  'opcion-no-disponible': 'El selector o la opción exacta no están disponibles, son ambiguos o quedaron cubiertos. Vuelve a leer el diálogo.',
};

const VALID_REASONS = new Set<string>(Object.keys(RESOLUTION_REASONS));

export function createBrowserResolutionError(reason: BrowserElementFailureReason): BrowserInteractionError {
  return new BrowserInteractionError(RESOLUTION_DETAILS[reason], RESOLUTION_REASONS[reason]);
}

/**
 * Localiza el elemento por referencia, lo desplaza al viewport si hace falta y
 * devuelve su punto de impacto actual. Recalcular el rectangulo en el momento
 * del clic evita usar coordenadas de un snapshot que el scroll ya invalido.
 *
 * Hay dos familias de referencia segun el backend que produjo la observacion:
 * `dom-N` la resuelve el registro del mundo aislado del agente, y `cdp-N` es un
 * `backendNodeId` de Chromium, que sobrevive a los re-render que invalidan una
 * referencia guardada en JavaScript.
 */
export async function resolveBrowserElement(contents: WebContents, ref: string, option?: string): Promise<BrowserElementResolution> {
  const action = option === undefined ? MEASURE_FUNCTION : SELECT_OPTION_FUNCTION;
  if (ref.startsWith(CDP_REF_PREFIX)) return resolveViaCdp(contents, ref, action, option);
  const raw = await runInAgentWorld(
    contents as unknown as AgentWorldTarget,
    buildResolveScript(ref, action, option),
  ) as Record<string, unknown> | null;
  return normalizeResolution(raw, ref);
}

export function sendBrowserClick(contents: WebContents, x: number, y: number): void {
  contents.focus();
  contents.sendInputEvent({ type: 'mouseMove', x, y });
  contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, x, y });
  contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, x, y });
}

function normalizeResolution(raw: Record<string, unknown> | null, ref: string): BrowserElementResolution {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'sin-registro' };
  if (raw.ok !== true) {
    const reason = String(raw.reason ?? 'referencia-vencida');
    return { ok: false, reason: VALID_REASONS.has(reason) ? reason as BrowserElementFailureReason : 'referencia-vencida' };
  }
  return {
    ok: true,
    target: {
      ref,
      tag: text(raw.tag, 30),
      role: text(raw.role, 40),
      name: text(raw.name, 180),
      type: text(raw.type, 40),
      href: text(raw.href, 500),
      disabled: raw.disabled === true,
      editable: raw.editable === true,
      x: integer(raw.x),
      y: integer(raw.y),
      occluded: raw.occluded === true,
    },
  };
}

/**
 * Resuelve un `backendNodeId`. `DOM.resolveNode` devuelve un manejador vivo al
 * nodo en el contexto de su propio marco; sobre el se ejecuta la misma logica de
 * medicion que en el camino de JavaScript. El manejador se libera siempre: un
 * objeto retenido impide que Chromium recolecte el nodo.
 */
async function resolveViaCdp(contents: WebContents, ref: string, action: string, option?: string): Promise<BrowserElementResolution> {
  const backendNodeId = Number(ref.slice(CDP_REF_PREFIX.length));
  if (!Number.isSafeInteger(backendNodeId) || backendNodeId <= 0) {
    return { ok: false, reason: 'referencia-vencida' };
  }
  try {
    return await withCdpSession(contents, ['DOM', 'Runtime'], async (send) => {
      let objectId: string | undefined;
      try {
        const resolved = await send('DOM.resolveNode', { backendNodeId }) as { object?: { objectId?: string } };
        objectId = resolved?.object?.objectId;
      } catch {
        // El nodo desaparecio del arbol entre la observacion y el clic.
        return { ok: false, reason: 'referencia-vencida' } as BrowserElementResolution;
      }
      if (!objectId) return { ok: false, reason: 'referencia-vencida' };
      try {
        const evaluated = await send('Runtime.callFunctionOn', {
          objectId,
          functionDeclaration: action,
          ...(option !== undefined ? { arguments: [{ value: option }] } : {}),
          returnByValue: true,
        }) as { result?: { value?: Record<string, unknown> }; exceptionDetails?: unknown };
        if (evaluated?.exceptionDetails) return { ok: false, reason: 'referencia-vencida' };
        return normalizeResolution(evaluated?.result?.value ?? null, ref);
      } finally {
        await send('Runtime.releaseObject', { objectId }).catch(() => undefined);
      }
    });
  } catch {
    // Sesion de inspeccion no disponible (DevTools abierto, pestana cerrada).
    return { ok: false, reason: 'sin-registro' };
  }
}

/**
 * Mide el nodo y traduce su punto de impacto al viewport de la pestana.
 *
 * Dentro de un iframe `getBoundingClientRect` devuelve coordenadas del propio
 * marco, pero `sendInputEvent` inyecta en la ventana: hay que sumar el
 * desplazamiento de cada marco padre. Si un padre es de otro origen no se puede
 * leer y se declara el fallo en vez de senalar un punto equivocado, que es lo
 * que provocaria un clic sobre algo que el usuario no pidio.
 */
const MEASURE_FUNCTION = `function () {
  const el = this;
  if (!el || !el.isConnected) return { ok: false, reason: 'referencia-vencida' };
  try { el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }); } catch {}
  const rect = el.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return { ok: false, reason: 'oculto' };
  if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) {
    return { ok: false, reason: 'oculto' };
  }
  let ventana = el.ownerDocument.defaultView;
  if (!ventana) return { ok: false, reason: 'marco-aislado' };
  const left = Math.ceil(Math.max(0, rect.left));
  const right = Math.ceil(Math.min(ventana.innerWidth, rect.right)) - 1;
  const top = Math.ceil(Math.max(0, rect.top));
  const bottom = Math.ceil(Math.min(ventana.innerHeight, rect.bottom)) - 1;
  if (left > right || top > bottom) return { ok: false, reason: 'fuera-de-vista' };
  const covered = (element, px, py) => {
    let target = element;
    let root = target.getRootNode();
    while (root.host) {
      const hit = root.elementFromPoint(px, py);
      if (!hit || (hit !== target && !target.contains(hit))) return true;
      target = root.host;
      root = target.getRootNode();
    }
    const hit = target.ownerDocument.elementFromPoint(px, py);
    return !hit || (hit !== target && !target.contains(hit));
  };
  let offsetX = 0;
  let offsetY = 0;
  const layers = [{ element: el, x: 0, y: 0 }];
  while (ventana !== ventana.top && layers.length <= 16) {
    let marco = null;
    try { marco = ventana.frameElement; } catch { return { ok: false, reason: 'marco-aislado' }; }
    if (!marco) return { ok: false, reason: 'marco-aislado' };
    const caja = marco.getBoundingClientRect();
    offsetX += caja.left + marco.clientLeft;
    offsetY += caja.top + marco.clientTop;
    layers.push({ element: marco, x: offsetX, y: offsetY });
    ventana = ventana.parent;
  }
  if (ventana !== ventana.top) return { ok: false, reason: 'marco-aislado' };
  const point = (widthRatio, heightRatio) => ({
    x: Math.round(left + (right - left) * widthRatio + offsetX),
    y: Math.round(top + (bottom - top) * heightRatio + offsetY),
  });
  const isOnTarget = ({ x, y }) => layers.every(layer =>
    !covered(layer.element, x - offsetX + layer.x, y - offsetY + layer.y));
  const center = point(0.5, 0.5);
  // Un encabezado fijo puede cubrir el centro sin bloquear todo el control.
  const visiblePoint = isOnTarget(center) ? center : [
    point(0.25, 0.25), point(0.75, 0.25), point(0.25, 0.75), point(0.75, 0.75),
  ].find(isOnTarget);
  const clean = (value) => String(value || '').replace(/[\\u0000-\\u001f\\u007f]+/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 180);
  const editable = !!el.matches && el.matches('input,textarea,select,[contenteditable="true"],[contenteditable=""]');
  const type = clean(el.type);
  return {
    ok: true,
    tag: (el.tagName || '').toLowerCase(),
    role: clean(el.getAttribute && el.getAttribute('role')),
    name: clean((el.getAttribute && el.getAttribute('aria-label')) || el.title || (type === 'password' ? '' : el.textContent)),
    type,
    href: typeof el.href === 'string' ? el.href.slice(0, 500) : '',
    disabled: !!el.disabled || (el.getAttribute && el.getAttribute('aria-disabled') === 'true'),
    editable,
    ...(visiblePoint ?? center),
    occluded: !visiblePoint,
  };
}`;

// El rótulo identifica una opción observada. Los valores del formulario
// permanecen dentro de la página. La operación sólo cambia la selección.
const SELECT_OPTION_FUNCTION = `function (label) {
  const el = this;
  const target = (${MEASURE_FUNCTION}).call(el);
  if (!target.ok) return target;
  const unavailable = { ok: false, reason: 'opcion-no-disponible' };
  if (target.tag !== 'select' || el.multiple || target.disabled || target.occluded || el.matches(':disabled') || el.closest('[inert]')) return unavailable;
  const key = text => text.trim().replace(/\\s+/g, ' ').toLowerCase();
  const matches = Array.from(el.options).filter(option =>
    !option.disabled && !option.hidden && !option.closest('optgroup[disabled],optgroup[hidden]') && key(option.label) === key(label));
  if (matches.length !== 1) return unavailable;
  if (el.selectedIndex === matches[0].index) return target;
  const win = el.ownerDocument.defaultView;
  const setter = Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, 'selectedIndex').set;
  setter.call(el, matches[0].index);
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
  el.dispatchEvent(new win.Event('change', { bubbles: true }));
  return el.selectedOptions[0] === matches[0] ? target : unavailable;
}`;

function buildResolveScript(ref: string, action: string, option?: string): string {
  return `(() => {
  const registry = window[${JSON.stringify(BROWSER_REF_REGISTRY_KEY)}];
  if (!registry || typeof registry.get !== 'function') return { ok: false, reason: 'sin-registro' };
  return (${action}).call(registry.get(${JSON.stringify(ref)}), ${JSON.stringify(option ?? '')});
})()`;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/[\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function integer(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}
