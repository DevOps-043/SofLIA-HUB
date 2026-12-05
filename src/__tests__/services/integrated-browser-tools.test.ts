import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeIntegratedBrowserTool } from '../../services/gemini-chat/integrated-browser-tools';
import { buildModelTools } from '../../services/gemini-chat/model-config';
import { setConfirmationHandler } from '../../services/computer-use/confirmation';
import * as permissions from '../../services/computer-use/permissions';
import { prepareToolResult } from '../../services/gemini-chat/tool-result-payload';

function observation() {
  return {
    success: true,
    state: { isVisible: true },
    observation: {
      id: 'obs-1',
      sequence: 1,
      capturedAt: '2026-08-05T12:00:00.000Z',
      tabId: 'tab-1',
      screenshot: 'data:image/png;base64,c2VjcmV0by12aXN1YWw=',
      dom: {
        title: 'Repositorio',
        url: 'https://github.com/example/repo',
        language: 'es',
        text: 'README público',
        headings: [{ level: 1, text: 'README', scope: 'document' }],
        landmarks: [],
        controls: [{ ref: 'dom-1', tag: 'a', role: 'link', name: 'Código', text: 'Código', type: '', href: 'https://github.com/example/repo', disabled: false, checked: null, rect: { x: 1, y: 1, width: 10, height: 10 }, scope: 'document' }],
        frames: [],
        viewport: { width: 1200, height: 800, scrollX: 0, scrollY: 0, documentWidth: 1200, documentHeight: 1200 },
        truncated: false,
      },
    },
  };
}

function installBrowserApi() {
  const api = {
    getState: vi.fn(async () => ({ success: true, state: { isVisible: true } })),
    getObservation: vi.fn(async (): Promise<Record<string, unknown>> => observation()),
    readActiveDocument: vi.fn(async () => ({ success: true, document: { tabId: 'tab-1', url: 'https://docs.google.com/document/d/1/edit', title: 'SofLIA Speakers', language: 'es', text: 'Contenido documental verificado', truncated: false } })),
    navigate: vi.fn(async () => ({ success: true, state: { isVisible: true } })),
    navigateForChat: vi.fn<(requestId: string, target: string) => Promise<Record<string, unknown>>>().mockImplementation(async () => observation()),
    cancelChatNavigation: vi.fn<(requestId: string) => Promise<{ success: boolean }>>().mockResolvedValue({ success: true }),
    listDownloads: vi.fn(async () => ({ success: true, downloads: [] as Array<Record<string, unknown>> })),
    onDownloadsChanged: vi.fn<(notify: (downloads: Array<Record<string, unknown>>) => void) => () => void>().mockImplementation(() => vi.fn()),
    clickElement: vi.fn(async (): Promise<Record<string, unknown>> => ({
      success: true,
      state: { isVisible: true },
      target: { ref: 'dom-1', tag: 'a', role: 'link', name: 'Código', type: '', href: 'https://github.com/example/repo', disabled: false, editable: false, x: 10, y: 20, occluded: false },
      warning: null,
    })),
    typeInElement: vi.fn(async () => ({
      success: true,
      state: { isVisible: true },
      target: { ref: 'dom-2', tag: 'input', role: '', name: 'Buscar', type: 'text', href: '', disabled: false, editable: true, x: 10, y: 20, occluded: false },
      warning: null,
    })),
    scrollView: vi.fn(async () => ({ success: true, state: { isVisible: true } })),
    goBack: vi.fn(async () => ({ success: true, state: { isVisible: true } })),
  };
  Object.defineProperty(window, 'integratedBrowser', { configurable: true, value: api });
  return api;
}

describe('herramientas deterministas del navegador integrado', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, 'integratedBrowser');
    setConfirmationHandler(null);
  });

  it('elige la opción observada mediante IPC y rechaza una etiqueta ausente antes de mutar', async () => {
    const api = installBrowserApi();
    const current = observation();
    const select = { ...current.observation.dom.controls[0], tag: 'select', role: '', href: '', options: ['Windows 11 25H2'] };
    api.getObservation.mockResolvedValue({ ...current, observation: { ...current.observation, dom: { ...current.observation.dom, controls: [select] } } });
    const unavailable = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1', option: '24H2' }));
    expect(unavailable).toMatchObject({ success: false, errorStage: 'target' });
    expect(api.clickElement).not.toHaveBeenCalled();
    const selected = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1', option: 'Windows 11 25H2' }));
    expect(selected).toMatchObject({ success: true, selectedOption: 'Windows 11 25H2' });
    expect(api.clickElement).toHaveBeenCalledExactlyOnceWith('dom-1', false, 'Windows 11 25H2');
  });

  it('el catálogo web excluye el orbe y sólo el turno mixto admite una acción externa explícita', async () => {
    installBrowserApi();
    const { browserTurnAllowsInvocation } = await import('../../services/gemini-chat/browser-turn-policy');
    const names = buildModelTools(true, 'gpt-6.1-terra', undefined, false, 'integrated').flatMap(group => group.functionDeclarations.map((item: { name: string }) => item.name));
    expect(names).toContain('click_browser_element');
    expect(names).not.toContain('use_computer');
    expect(names).not.toContain('show_visual_guidance');
    expect(browserTurnAllowsInvocation('mixed', 'use_computer', { backend: 'browser' })).toBe(false);
    expect(browserTurnAllowsInvocation('mixed', 'use_computer', { backend: 'desktop', start_url: 'https://example.com' })).toBe(false);
    expect(browserTurnAllowsInvocation('mixed', 'use_computer', { backend: 'desktop' })).toBe(true);
  });

  it('publica el estado y la fase del resultado web sin adjuntar datos del navegador a la actividad', async () => {
    const api = installBrowserApi();
    api.navigateForChat.mockResolvedValueOnce({ success: false, error: 'DETALLE PRIVADO DEL NAVEGADOR' });
    api.navigateForChat.mockResolvedValueOnce({ success: true, state: { isVisible: true, isLoading: true } });
    const { executeGeminiToolCall } = await import('../../services/gemini-chat/tool-dispatch');
    const onActivity = vi.fn();
    const run = () => executeGeminiToolCall('navigate_integrated_browser', { target: 'https://example.test' }, { onActivity }, [], []);
    await run();
    expect(onActivity).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed', detail: 'navigation' }));
    await run();
    expect(onActivity).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'pending', detail: 'loading' }));
    await run();
    expect(onActivity).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'completed' }));
    expect(onActivity.mock.lastCall?.[0]).not.toHaveProperty('detail');
    expect(JSON.stringify(onActivity.mock.calls)).not.toMatch(/DETALLE PRIVADO DEL NAVEGADOR|example\.test/);
  });

  it('publica el motivo fijo del clic bloqueado y descarta diagnósticos no reconocidos', async () => {
    const api = installBrowserApi();
    const privateError = 'TEXTO PRIVADO DEL SITIO';
    api.clickElement.mockResolvedValueOnce({ success: false, error: privateError, interactionDetail: 'control-covered' });
    api.clickElement.mockResolvedValueOnce({ success: false, error: privateError, interactionDetail: privateError });
    const { executeGeminiToolCall } = await import('../../services/gemini-chat/tool-dispatch');
    const onActivity = vi.fn();
    const run = () => executeGeminiToolCall('click_browser_element', { ref: 'dom-1' }, { onActivity }, [], []);
    await run();
    expect(onActivity).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed', detail: 'control-covered' }));
    await run();
    expect(onActivity).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed', detail: 'interaction' }));
    expect(JSON.stringify(onActivity.mock.calls)).not.toMatch(/TEXTO PRIVADO DEL SITIO|dom-1|github\.com/);
  });

  it('IBT-001: read_browser_dom devuelve DOM saneado sin captura base64', async () => {
    const api = installBrowserApi();

    const result = JSON.parse(await executeIntegratedBrowserTool('read_browser_dom', { refresh: true }));

    expect(api.getObservation).toHaveBeenCalledWith(true, { domOnly: true });
    expect(result).toMatchObject({
      success: true,
      source: 'integrated-browser-dom',
      tabId: 'tab-1',
      dom: { title: 'Repositorio', text: 'README público' },
      untrustedContent: true,
    });
    expect(JSON.stringify(result)).not.toContain('c2VjcmV0by12aXN1YWw');
  });

  it('conserva el destino cargado si falla leer su DOM y distingue un fallo de carga', async () => {
    const api = installBrowserApi();
    api.navigateForChat.mockResolvedValueOnce({ success: true, state: { isVisible: true, url: 'https://example.com/pagina?id=privado' },
      observation: null, observationError: 'La lectura DOM se interrumpió.' });
    const args = { target: 'https://example.com/pagina' };
    const loaded = JSON.parse(await executeIntegratedBrowserTool('navigate_integrated_browser', args));
    expect(loaded).toMatchObject({ success: true, navigated: true, url: args.target, errorStage: 'dom', domUnavailable: 'La lectura DOM se interrumpió.' });
    api.navigateForChat.mockResolvedValueOnce({ success: false, error: 'El sitio no terminó de cargar.' });
    expect(JSON.parse(await executeIntegratedBrowserTool('navigate_integrated_browser', args)))
      .toEqual({ success: false, errorStage: 'navigation', error: 'El sitio no terminó de cargar.' });
  });

  it('revela por fragmento y conserva la referencia encontrada para el siguiente paso', async () => {
    const api = installBrowserApi();
    const current = observation();
    api.getObservation.mockResolvedValueOnce({ ...current, observation: { ...current.observation,
      dom: { ...current.observation.dom, matchedLinkRef: 'dom-1' } } });
    const result = JSON.parse(await executeIntegratedBrowserTool('scroll_integrated_browser', { find_link: ' Código ' }));
    expect(api.getObservation).toHaveBeenCalledWith(true, { domOnly: true, findLink: 'Código' });
    expect(api.clickElement).not.toHaveBeenCalled();
    expect(api.scrollView).not.toHaveBeenCalled();
    expect(result).toMatchObject({ success: true, dom: { matchedLinkRef: 'dom-1' } });
  });

  it('conserva el DOM útil en el payload real del modelo cuando la página es grande', async () => {
    const api = installBrowserApi();
    const current = observation();
    const { dom } = current.observation;
    dom.text = 'Contenido abundante "citado". '.repeat(800);
    const link = { ...dom.controls[0], ref: 'dom-descarga', href: 'https://example.com/archivo.zip' };
    dom.controls = [...Array.from({ length: 120 }, (_, index) => ({ ...dom.controls[0], ref: `dom-${index}`,
      name: `Enlace ${index}`, text: 'a'.repeat(220), href: `https://example.com/${'ruta/'.repeat(40)}${index}` })), link];
    api.getObservation.mockResolvedValueOnce({ ...current, observation: { ...current.observation,
      dom: { ...dom, matchedLinkRef: link.ref } } });

    const observed = await executeIntegratedBrowserTool('scroll_integrated_browser', { find_link: 'archivo.zip' });
    const modelResult = JSON.parse(prepareToolResult(observed).text);
    expect(modelResult.dom).toMatchObject({ title: 'Repositorio', matchedLinkRef: link.ref, truncated: true });
    expect(modelResult.dom.controls).toContainEqual(expect.objectContaining({ ref: link.ref, href: link.href }));
    expect(modelResult.dom.controls.length).toBeGreaterThan(1);
  });

  it('IBT-012: read_active_document devuelve el documento activo con identidad y paginación', async () => {
    const api = installBrowserApi();

    const result = JSON.parse(await executeIntegratedBrowserTool('read_active_document', { offset: 0 }));

    expect(api.readActiveDocument).toHaveBeenCalled();
    expect(result).toMatchObject({
      success: true,
      source: 'integrated-browser-document',
      document: {
        tabId: 'tab-1',
        title: 'SofLIA Speakers',
        text: 'Contenido documental verificado',
        offset: 0,
        nextOffset: null,
        hasMore: false,
      },
      untrustedContent: true,
    });
  });

  it('busca una frase literal fuera del viewport con la lectura documental existente', async () => {
    const api = installBrowserApi();
    const result = await api.readActiveDocument();
    result.document.text = `6x0x9954x1 ${'contenido distante '.repeat(850)} Versión exacta: 6.0.9954.1 Rev. A`;
    api.readActiveDocument.mockResolvedValueOnce(result);
    api.readActiveDocument.mockClear();

    const evidence = JSON.parse(await executeIntegratedBrowserTool('read_active_document', { query: '6.0.9954.1' }));

    expect(evidence).toMatchObject({ success: true, document: { tabId: 'tab-1' }, untrustedContent: true });
    expect(evidence.matches).toEqual([expect.stringContaining('Versión exacta: 6.0.9954.1 Rev. A')]);
    expect(evidence.document.text).toBeUndefined();
    expect(api.readActiveDocument).toHaveBeenCalledOnce();
    expect(api.scrollView).not.toHaveBeenCalled();
  });

  it('distingue una búsqueda sin evidencia y rechaza mezclarla con paginación', async () => {
    const api = installBrowserApi();
    const absent = JSON.parse(await executeIntegratedBrowserTool('read_active_document', { query: 'Windows 11 26H2' }));
    const invalid = JSON.parse(await executeIntegratedBrowserTool('read_active_document', { query: 'Windows', offset: 0 }));

    expect(absent).toMatchObject({ success: true, matches: [] });
    expect(invalid.success).toBe(false);
    expect(api.readActiveDocument).toHaveBeenCalledOnce();
  });

  it('IBT-002: navegación directa conserva la sesión y relee el DOM sin desktopAgent', async () => {
    const api = installBrowserApi();
    const desktopSpy = vi.fn();
    Object.defineProperty(window, 'desktopAgent', { configurable: true, value: { executeTask: desktopSpy } });

    const result = JSON.parse(await executeIntegratedBrowserTool('navigate_integrated_browser', {
      target: 'https://github.com/example/repo',
    }));

    expect(api.navigateForChat).toHaveBeenCalledWith(expect.any(String), 'https://github.com/example/repo');
    expect(api.getObservation).not.toHaveBeenCalled();
    expect(desktopSpy).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    Reflect.deleteProperty(window, 'desktopAgent');
  });

  it('IBT-003: una pestaña no visible falla sin inventar DOM', async () => {
    const api = installBrowserApi();
    api.getState.mockResolvedValueOnce({ success: true, state: { isVisible: false } });

    const result = JSON.parse(await executeIntegratedBrowserTool('read_browser_dom', {}));

    expect(result.success).toBe(false);
    expect(api.getObservation).not.toHaveBeenCalled();
  });

  it('IBT-004: el catálogo expone lectura/navegación aunque Computer Use esté deshabilitado', () => {
    installBrowserApi();

    const tools = buildModelTools(false, 'gemini-3.8-flash');
    const declarations = tools.flatMap((group) => group.functionDeclarations || []);

    expect(declarations).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'read_browser_dom' }),
      expect.objectContaining({ name: 'read_active_document' }),
      expect.objectContaining({ name: 'navigate_integrated_browser' }),
    ]));
    expect(declarations.some((tool) => tool.name === 'use_computer')).toBe(false);
  });

  it('IBT-005: una observación pausada no se reactiva ni escala a Computer Use', async () => {
    const api = installBrowserApi();
    api.getObservation.mockResolvedValueOnce({
      success: true,
      state: { isVisible: true },
      observation: null,
      observationStatus: { enabled: false },
    });
    const desktopSpy = vi.fn();
    Object.defineProperty(window, 'desktopAgent', { configurable: true, value: { executeTask: desktopSpy } });

    const result = JSON.parse(await executeIntegratedBrowserTool('read_browser_dom', { refresh: true }));

    expect(result.success).toBe(false);
    expect(desktopSpy).not.toHaveBeenCalled();
    Reflect.deleteProperty(window, 'desktopAgent');
  });

  it('IBT-006: una navegación en frío usa el mismo navegador sin exigir estado visible', async () => {
    const api = installBrowserApi();
    api.getState.mockResolvedValueOnce({ success: true, state: { isVisible: false } });

    const result = JSON.parse(await executeIntegratedBrowserTool('navigate_integrated_browser', {
      target: 'https://example.com',
    }));

    expect(result.success).toBe(true);
    expect(api.getState).not.toHaveBeenCalled();
    expect(api.navigate).not.toHaveBeenCalled();
    expect(api.getObservation).not.toHaveBeenCalled();
  });

  it('cancela una apertura en curso usando el identificador de la llamada', async () => {
    const api = installBrowserApi();
    const controller = new AbortController();
    let answer!: (result: Record<string, unknown>) => void;
    api.navigateForChat.mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
    const operation = executeIntegratedBrowserTool('navigate_integrated_browser', { target: 'https://example.com' }, controller.signal);
    controller.abort();
    const [[requestId]] = api.navigateForChat.mock.calls;
    expect(api.cancelChatNavigation).toHaveBeenCalledWith(requestId);
    answer(observation());
    await expect(operation).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('espera la transferencia identificada y sólo confirma la ruta que publicó el navegador', async () => {
    const api = installBrowserApi();
    const id = '1eb01ba1-65e4-4762-80f2-fa30f9000fd9';
    const record = { id, filename: 'prueba.txt', state: 'progressing', receivedBytes: 1 };
    api.listDownloads.mockResolvedValue({ success: true, downloads: [record] });
    const incomplete = JSON.parse(await executeIntegratedBrowserTool('inspect_browser_downloads', { download_id: id }));
    expect(incomplete).toMatchObject({ completed: false, download: { state: 'progressing' } });
    const wait = executeIntegratedBrowserTool('inspect_browser_downloads', { download_id: id, wait: true });
    await vi.waitFor(() => expect(api.onDownloadsChanged).toHaveBeenCalledOnce());
    const [[notify]] = api.onDownloadsChanged.mock.calls;
    notify([{ ...record, state: 'completed', savedPath: 'C:\\Descargas\\prueba.txt' }]);
    expect(JSON.parse(await wait)).toMatchObject({ completed: true, download: { savedPath: 'C:\\Descargas\\prueba.txt' } });
    expect(api.onDownloadsChanged.mock.results[0].value).toHaveBeenCalledOnce();
  });

  it('distingue el fin de la espera del fin de una transferencia que sigue avanzando', async () => {
    vi.useFakeTimers();
    try {
      const api = installBrowserApi();
      const id = '1eb01ba1-65e4-4762-80f2-fa30f9000fd9';
      const record = { id, filename: 'prueba.txt', state: 'progressing', receivedBytes: 1 };
      api.listDownloads.mockResolvedValueOnce({ success: true, downloads: [record] })
        .mockResolvedValueOnce({ success: true, downloads: [{ ...record, receivedBytes: 10 }] });
      const operation = executeIntegratedBrowserTool('inspect_browser_downloads', { download_id: id, wait: true });
      await vi.advanceTimersByTimeAsync(45_000);
      expect(JSON.parse(await operation)).toMatchObject({ completed: false, waitTimedOut: true, madeProgress: true, download: { id, receivedBytes: 10 } });
      expect(api.onDownloadsChanged.mock.results[0].value).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });

  it('un clic de descarga espera el registro nuevo y conserva el resultado aunque cambie el DOM', async () => {
    const api = installBrowserApi();
    const previous = { id: 'anterior', filename: 'anterior.zip', state: 'completed' };
    const transfer = { id: 'nueva', filename: 'paquete.exe', state: 'progressing' };
    api.listDownloads.mockResolvedValue({ success: true, downloads: [previous] });
    api.getObservation.mockResolvedValueOnce(observation()).mockRejectedValueOnce(new Error('El documento cambió.'));
    const operation = executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1', wait_for_download: true });
    await vi.waitFor(() => expect(api.onDownloadsChanged).toHaveBeenCalledOnce());
    const [[notify]] = api.onDownloadsChanged.mock.calls;
    notify([previous, transfer]);
    expect(JSON.parse(await operation)).toMatchObject({ success: true, acted: { ref: 'dom-1' }, domUnavailable: expect.any(String),
      downloadAttempt: { status: 'observed', candidates: [transfer], sourcePage: 'https://github.com/example/repo' } });
    expect(api.clickElement).toHaveBeenCalledOnce();
    expect(api.onDownloadsChanged.mock.results[0].value).toHaveBeenCalledOnce();
  });

  it('si el sitio devuelve una página de error, conserva su DOM y el clic no se repite', async () => {
    vi.useFakeTimers();
    try {
      const api = installBrowserApi();
      const outcome = observation();
      outcome.observation.dom.title = 'Download Not Complete';
      api.getObservation.mockResolvedValueOnce(observation()).mockResolvedValueOnce(outcome);
      const operation = executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1', wait_for_download: true });
      await vi.advanceTimersByTimeAsync(8_000);
      expect(JSON.parse(await operation)).toMatchObject({ success: true, dom: { title: 'Download Not Complete' },
        downloadAttempt: { status: 'not-observed' } });
      expect(api.clickElement).toHaveBeenCalledOnce();
      expect(api.onDownloadsChanged.mock.results[0].value).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });

  it('IBT-007: el clic determinista actúa por referencia y devuelve el DOM posterior', async () => {
    const api = installBrowserApi();
    const desktopSpy = vi.fn();
    Object.defineProperty(window, 'desktopAgent', { configurable: true, value: { executeTask: desktopSpy } });

    const result = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', {
      ref: 'dom-1',
      reason: 'Abrir el correo de la bandeja',
    }));

    expect(api.clickElement).toHaveBeenCalledWith('dom-1');
    expect(api.getObservation).toHaveBeenLastCalledWith(true, { domOnly: true });
    expect(desktopSpy).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: true,
      source: 'integrated-browser-controller',
      acted: { ref: 'dom-1', name: 'Código' },
      dom: { title: 'Repositorio' },
      untrustedContent: true,
    });
    Reflect.deleteProperty(window, 'desktopAgent');
  });

  it('espera al documento de destino y no entrega las referencias de la página anterior', async () => {
    vi.useFakeTimers();
    try {
      const api = installBrowserApi();
      const source = observation();
      const loading = { success: true, state: { isVisible: true, isLoading: true } };
      const destination = observation();
      destination.observation.dom.url = 'https://github.com/example/descargas';
      destination.observation.dom.title = 'Descargas';
      api.getObservation.mockResolvedValueOnce(source).mockResolvedValueOnce(source)
        .mockResolvedValueOnce(loading).mockResolvedValueOnce(destination);
      api.getState.mockResolvedValueOnce(source).mockResolvedValueOnce(loading).mockResolvedValueOnce(destination);

      const operation = executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' });
      await vi.advanceTimersByTimeAsync(750);
      expect(JSON.parse(await operation)).toMatchObject({ success: true, destinationChanged: true, dom: { title: 'Descargas' } });
      expect(api.clickElement).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });

  it.each([true, false])('renueva la lectura del enlace solamente si sigue en la misma pestaña (%s)', async sameTab => {
    vi.useFakeTimers();
    try {
      const api = installBrowserApi();
      const source = observation();
      const href = 'https://github.com/example/descargas';
      source.observation.dom.controls[0].href = href;
      const destination = observation();
      destination.observation.dom.url = href;
      destination.observation.dom.text = 'Archivo verificado';
      const nextState = { success: true, state: { isVisible: true, url: href, activeTabId: sameTab ? 'tab-1' : 'tab-2' } };
      api.getState.mockResolvedValueOnce(source).mockResolvedValueOnce(nextState);
      api.getObservation.mockResolvedValueOnce(source)
        .mockResolvedValueOnce({ success: false, error: 'El contexto de lectura cambió.' })
        .mockResolvedValueOnce(destination);

      const operation = executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' });
      await vi.advanceTimersByTimeAsync(500);
      const result = JSON.parse(await operation);
      expect(api.clickElement).toHaveBeenCalledOnce();
      if (sameTab) {
        expect(result).toMatchObject({ success: true, destinationChanged: true, dom: { text: 'Archivo verificado' } });
        expect(api.getObservation).toHaveBeenCalledTimes(3);
      } else {
        expect(result).toMatchObject({ success: true, errorStage: 'dom', domUnavailable: 'El contexto de lectura cambió.' });
        expect(result.dom).toBeUndefined();
        expect(api.getObservation).toHaveBeenCalledTimes(2);
      }
    } finally { vi.useRealTimers(); }
  });

  it.each([false, true])('recupera la lectura posterior al clic con confirmación tardía del destino (%s)', async delayed => {
    vi.useFakeTimers();
    try {
      const api = installBrowserApi();
      const source = observation();
      const href = 'https://github.com/example/descargas';
      source.observation.dom.controls[0].href = href;
      const destination = observation();
      destination.observation.dom.url = href;
      destination.observation.dom.title = 'Ficha verificada';
      const settled = { success: true, state: { isVisible: true, isLoading: false, url: href, activeTabId: 'tab-1' } };
      const initial = { ...settled, state: { ...settled.state, url: source.observation.dom.url } };
      api.getState.mockResolvedValueOnce(source).mockResolvedValueOnce(delayed ? initial : settled).mockResolvedValueOnce(settled);
      const stale = { success: false, error: 'La lectura perdió vigencia.' };
      api.getObservation.mockResolvedValueOnce(source);
      if (!delayed) api.getObservation.mockResolvedValueOnce({ success: true, state: { isVisible: true, isLoading: true }, observation: null });
      api.getObservation.mockResolvedValueOnce(stale).mockResolvedValueOnce(destination);

      const operation = executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' });
      await vi.advanceTimersByTimeAsync(750);
      expect(JSON.parse(await operation)).toMatchObject({ success: true, destinationChanged: true, dom: { title: 'Ficha verificada' } });
      expect(api.clickElement).toHaveBeenCalledOnce();
      expect(api.getObservation).toHaveBeenCalledTimes(delayed ? 3 : 4);
    } finally { vi.useRealTimers(); }
  });

  it.each(['abierta por el enlace', 'abierta antes del clic', 'abierta desde otra pestaña'])('verifica la nueva pestaña %s antes de recuperar su DOM', async origin => {
    vi.useFakeTimers();
    try {
      const api = installBrowserApi();
      const source = observation();
      const href = 'https://github.com/example/descargas';
      source.observation.dom.controls[0].href = href;
      const destination = observation();
      destination.observation.tabId = 'tab-2';
      destination.observation.dom.url = href;
      const openedBy = { tabId: origin === 'abierta desde otra pestaña' ? 'tab-3' : 'tab-1', at: Date.now() + (origin === 'abierta antes del clic' ? -1000 : 100) };
      const nextState = { success: true, state: { isVisible: true, url: href, activeTabId: 'tab-2', tabs: [{ id: 'tab-2', openedBy }] } };
      api.getState.mockResolvedValueOnce(source).mockResolvedValueOnce(nextState);
      api.getObservation.mockResolvedValueOnce(source)
        .mockResolvedValueOnce({ success: false, error: 'El documento de origen cambió.' })
        .mockResolvedValueOnce(destination);

      const operation = executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' });
      await vi.advanceTimersByTimeAsync(750);
      const result = JSON.parse(await operation);
      expect(api.clickElement).toHaveBeenCalledOnce();
      if (origin === 'abierta por el enlace') {
        expect(result).toMatchObject({ success: true, destinationChanged: true, dom: { url: href } });
        expect(api.getObservation).toHaveBeenCalledTimes(3);
      } else {
        expect(result).toMatchObject({ success: true, errorStage: 'dom' });
        expect(api.getObservation).toHaveBeenCalledTimes(2);
      }
    } finally { vi.useRealTimers(); }
  });

  it('renueva el DOM para revisar un clic y lo bloquea si la referencia ya no existe', async () => {
    const api = installBrowserApi();
    api.getObservation.mockResolvedValueOnce({ success: true, observation: null });
    const found = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' }));
    expect(found.success).toBe(true);
    expect(api.getObservation.mock.calls.slice(0, 2)).toEqual([[false, { domOnly: true }], [true, { domOnly: true }]]);
    api.clickElement.mockClear();
    const missing = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-9' }));
    expect(missing).toMatchObject({ success: false });
    expect(api.clickElement).not.toHaveBeenCalled();
  });

  it('IBT-008: un control irreversible exige confirmación y se cancela sin actuar', async () => {
    const api = installBrowserApi();
    api.getObservation.mockResolvedValueOnce({
      success: true,
      state: { isVisible: true },
      observation: {
        ...observation().observation,
        dom: {
          ...observation().observation.dom,
          controls: [{ ref: 'dom-9', tag: 'button', role: 'button', name: 'Eliminar definitivamente', text: 'Eliminar', type: '', href: '', disabled: false, checked: null, rect: { x: 1, y: 1, width: 10, height: 10 }, scope: 'document' }],
        },
      },
    });
    const confirm = vi.fn(async () => false);
    setConfirmationHandler(confirm);

    const result = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-9' }));

    expect(confirm).toHaveBeenCalledWith('click_browser_element', expect.stringContaining('Eliminar definitivamente'), expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(api.clickElement).not.toHaveBeenCalled();
    expect(result).toMatchObject({ success: false, error: 'Acción cancelada por el usuario.' });
    setConfirmationHandler(null);
  });

  it.each(['click_browser_element', 'type_in_browser_element'])('retira la autorización de %s al vencer y descarta una aprobación tardía', async (tool) => {
    vi.useFakeTimers();
    const api = installBrowserApi();
    const observed = observation();
    observed.observation.dom.controls[0].name = 'Enviar';
    api.getObservation.mockResolvedValueOnce(observed);
    let reviewSignal: AbortSignal | undefined;
    let approve!: (decision: true) => void;
    const review = new Promise<true>(resolve => { approve = resolve; });
    setConfirmationHandler((_tool, _description, options) => {
      reviewSignal = options?.signal;
      return review;
    });
    try {
      const action = executeIntegratedBrowserTool(tool, { ref: 'dom-1', text: 'Consulta de prueba', submit: true });
      await vi.advanceTimersByTimeAsync(0);
      expect(reviewSignal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(25_000);
      expect(reviewSignal?.aborted).toBe(true);
      expect(JSON.parse(await action)).toMatchObject({ success: false, errorStage: 'confirmation', error: expect.stringMatching(/venció/) });
      approve(true);
      await Promise.resolve();
      expect(api.clickElement).not.toHaveBeenCalled();
      expect(api.typeInElement).not.toHaveBeenCalled();
    } finally {
      approve(true);
      vi.useRealTimers();
    }
  });

  it('IBT-009: escritura, desplazamiento y retroceso quedan fuera de Computer Use', async () => {
    const api = installBrowserApi();

    const typed = JSON.parse(await executeIntegratedBrowserTool('type_in_browser_element', {
      ref: 'dom-2',
      text: 'facturas',
      submit: false,
    }));
    const scrolled = JSON.parse(await executeIntegratedBrowserTool('scroll_integrated_browser', { direction: 'down', amount: 5 }));
    const back = JSON.parse(await executeIntegratedBrowserTool('go_back_integrated_browser', {}));

    expect(api.typeInElement).toHaveBeenCalledWith('dom-2', 'facturas', false);
    expect(api.scrollView).toHaveBeenCalledWith('down', 5);
    expect(api.goBack).toHaveBeenCalled();
    expect(typed.success).toBe(true);
    expect(scrolled.success).toBe(true);
    expect(back.success).toBe(true);
  });

  it('IBT-011: enviar con Enter exige confirmacion y no escribe si se cancela', async () => {
    const api = installBrowserApi();
    const confirm = vi.fn(async () => false);
    setConfirmationHandler(confirm);

    const result = JSON.parse(await executeIntegratedBrowserTool('type_in_browser_element', {
      ref: 'dom-2',
      text: 'Resumen ejecutivo',
      submit: true,
    }));

    expect(confirm).toHaveBeenCalledWith('type_in_browser_element', expect.stringContaining('Resumen ejecutivo'), expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(api.typeInElement).not.toHaveBeenCalled();
    expect(result).toMatchObject({ success: false, error: 'Acción cancelada por el usuario.' });
  });

  it('Acceso completo ejecuta clic y envío sin una revisión adicional del chat', async () => {
    const api = installBrowserApi();
    const observed = observation();
    observed.observation.dom.controls[0].name = 'Eliminar definitivamente';
    api.getObservation.mockResolvedValueOnce(observed);
    const review = vi.fn(async () => false);
    setConfirmationHandler(review);
    const fullAccess = vi.spyOn(permissions, 'isFullComputerAccess').mockResolvedValue(true);
    try {
      expect(JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' })).success).toBe(true);
      expect(JSON.parse(await executeIntegratedBrowserTool('type_in_browser_element', { ref: 'dom-2', text: 'Resumen', submit: true })).success).toBe(true);
      expect(api.clickElement).toHaveBeenCalledWith('dom-1', true);
      expect(api.typeInElement).toHaveBeenCalledWith('dom-2', 'Resumen', true, true);
      expect(review).not.toHaveBeenCalled();
    } finally { fullAccess.mockRestore(); }
  });

  it('IBT-010: sin pestaña visible el controlador no actúa', async () => {
    const api = installBrowserApi();
    api.getState.mockResolvedValue({ success: true, state: { isVisible: false } });

    const result = JSON.parse(await executeIntegratedBrowserTool('click_browser_element', { ref: 'dom-1' }));

    expect(result.success).toBe(false);
    expect(api.clickElement).not.toHaveBeenCalled();
  });
});
