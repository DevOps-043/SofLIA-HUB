/**
 * Tests de prioridad de rutas en sendMessageStream: una ORDEN de accion sobre
 * la computadora debe ir al loop de herramientas aunque mencione palabras de
 * investigacion ("ultima version"); el grounding web queda para consultas
 * informativas sin accion ejecutable.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrowserObservationSnapshot } from '../../services/integrated-browser-service';
import { createMockChat, getGeminiChatMocks } from './gemini-chat.setup';

const groundingMocks = vi.hoisted(() => ({
  sendGroundedMessage: vi.fn(async () => ({
    stream: (async function* () { yield 'respuesta con fuentes'; })(),
    response: Promise.resolve({}),
    toolCalls: [],
    generatedImages: [],
  })),
}));

const providerMocks = vi.hoisted(() => ({
  workerCall: vi.fn(),
  sendOpenAIMessageStream: vi.fn(async () => ({
    stream: (async function* () { yield 'respuesta OpenAI'; })(),
    sources: Promise.resolve(null),
    toolCalls: [],
    generatedImages: [],
  })),
}));
vi.mock('../../services/openai-chat/client', () => ({ getOpenAI: async () => ({ responses: { create: providerMocks.workerCall } }) }));

vi.mock('../../services/openai-chat', () => ({
  sendOpenAIMessageStream: providerMocks.sendOpenAIMessageStream,
}));

vi.mock('../../services/gemini-chat/web-grounding', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/gemini-chat/web-grounding')>();
  return { ...actual, sendGroundedMessage: groundingMocks.sendGroundedMessage };
});

const { mockChatsCreate } = getGeminiChatMocks();

function installVisibleBrowserObservation(options?: { observation?: BrowserObservationSnapshot | null }) {
  const observation = options && 'observation' in options ? options.observation : {
    id: 'obs-contextual', sequence: 9, capturedAt: '2026-08-05T12:00:00.000Z', tabId: 'tab-chat',
    screenshot: 'data:image/png;base64,Y2hhdC12aXNpYmxl',
    dom: {
      title: 'Correo de SofLIA', url: 'https://mail.google.com/mail/u/0/#chat/home', language: 'es',
      text: 'Ernesto Hernández Martínez compartió Tencent Cloud · GitHub', headings: [], landmarks: [],
      controls: [{ ref: 'dom-1', tag: 'a', role: 'link', name: 'Tencent Cloud · GitHub', text: 'https://github.com/TencentCloud', type: '', href: 'https://github.com/TencentCloud', disabled: false, checked: null, rect: { x: 1, y: 1, width: 20, height: 10 }, scope: 'document' }],
      images: [{ url: 'https://github.com/hero.png', alt: 'Diagrama del repositorio', width: 1200, height: 700 }],
      frames: [], viewport: { width: 1200, height: 800, scrollX: 0, scrollY: 0, documentWidth: 1200, documentHeight: 800 }, truncated: false,
    },
  };
  const api = {
    getState: vi.fn(async () => ({
      success: true,
      state: { isVisible: true, url: 'https://mail.google.com/mail/u/0/#chat/home', title: 'Correo de SofLIA' },
    })),
    getObservation: vi.fn(async () => ({
      success: true,
      observation,
      state: { isVisible: true, url: 'https://mail.google.com/mail/u/0/#chat/home', title: 'Correo de SofLIA' },
    })),
    readActiveDocument: vi.fn(async () => ({
      success: true,
      document: {
        tabId: 'tab-doc',
        url: 'https://docs.google.com/document/d/1/edit',
        title: 'SofLIA Speakers V1.0',
        language: 'es',
        text: 'SofLIA Speakers conecta especialistas en transformación empresarial mediante inteligencia artificial.',
        truncated: false,
      },
    })),
  };
  Object.defineProperty(window, 'integratedBrowser', { configurable: true, value: api });
  return api;
}

describe('gemini-chat: prioridad accion vs grounding web', () => {
  it('carga una vez el inventario y conserva Terra para la solicitud de revisar y descargar controladores', async () => {
    const { executeComputerTool } = await import('../../services/computer-use-service');
    const getSystemInfo = vi.mocked(executeComputerTool).mockResolvedValueOnce(JSON.stringify({
      success: true, inventory: { status: 'detected', model: 'Modelo QA', drivers: [{ name: 'Adaptador QA', version: '30.0.0.1' }] },
    }));
    try {
      const { sendMessageStream } = await import('../../services/gemini-chat');
      const onActivity = vi.fn();
      await sendMessageStream('revisa si de los controladores hay alguno actualizable en sus respectivas páginas y descárgalos', [],
        { model: 'gpt-6.1-terra', onActivity });
      expect(getSystemInfo).toHaveBeenCalledExactlyOnceWith('get_system_info', { drivers: true }, expect.any(AbortSignal));
      expect(onActivity).toHaveBeenCalledWith(expect.objectContaining({ name: 'driver_inventory', status: 'completed' }));
      expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
        modelId: 'gpt-6.1-terra', useToolLoop: true, useWebSearch: true, computerActionTurn: true, driverReview: true,
        finalMessage: expect.stringContaining('30.0.0.1'),
        options: expect.objectContaining({ browserTurnSurface: 'integrated' }),
        systemInstruction: expect.stringContaining('No abras instaladores'),
      }));
      await sendMessageStream('¿Cómo reviso y actualizo controladores?', [], { model: 'gpt-6.1-terra' });
      expect(getSystemInfo).toHaveBeenCalledTimes(1);
      const { executeGeminiToolCall } = await import('../../services/gemini-chat/tool-dispatch');
      const options = { driverInventory: { version: 'inicial' } };
      const initial = await executeGeminiToolCall('get_system_info', { drivers: true }, options, [], []);
      expect(initial.functionResponse.response).toEqual(options.driverInventory);
      getSystemInfo.mockResolvedValueOnce('{"version":"actual"}');
      const current = await executeGeminiToolCall('get_system_info', { drivers: true, refresh: true }, options, [], []);
      expect(current.functionResponse.response).toEqual({ version: 'actual' });
      await sendMessageStream('Descárgalos', [], { model: 'gpt-6.1-terra' });
      expect(providerMocks.sendOpenAIMessageStream).toHaveBeenLastCalledWith(expect.objectContaining({
        useToolLoop: true, computerActionTurn: true, driverReview: false,
      }));
      expect(getSystemInfo).toHaveBeenCalledTimes(2);
    } finally {
      getSystemInfo.mockClear();
    }
  });

  it.each([
    ['descárgalos eh instálalos', 'mixed', 'Con la aprobación correspondiente, usa el agente de escritorio'],
    ['descárgalos y no los instales', 'integrated', 'No abras instaladores'],
    ['descárgalos y dime cómo instalar', 'integrated', 'No abras instaladores'],
    ['descárgalos y dime cómo se instala cada uno', 'integrated', 'No abras instaladores'],
  ])('separa la revisión web de la instalación para «%s»', async (action, surface, instruction) => {
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream(`revisa si de los controladores hay alguno actualizable en sus respectivas páginas y ${action}`, [],
      { model: 'gpt-6.1-terra' });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenLastCalledWith(expect.objectContaining({
      driverReview: true, options: expect.objectContaining({ browserTurnSurface: surface }),
      systemInstruction: expect.stringContaining(instruction),
    }));
  });

  it('entrega al coordinador los dos aportes reales y al equipo el encargo del historial', async () => {
    providerMocks.workerCall.mockResolvedValue({ output_text: 'Propuesta del especialista' });
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('usa los multiagentes para que cada uno proponga algo diferente', [
      { role: 'user', text: 'Activación breve para Rethink & Delight' },
      { role: 'model', text: 'No tengo una herramienta multiagente' },
    ], { model: 'gpt-5.6-luna', thinking: { id: 'max', level: 'max' } });
    expect(providerMocks.workerCall).toHaveBeenCalledTimes(2);
    expect(providerMocks.workerCall.mock.calls[0][0].input).toContain('Rethink & Delight');
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      finalMessage: expect.stringContaining('Propuesta del especialista'),
      systemInstruction: expect.stringContaining('"aportesCompletos":2'),
      options: expect.objectContaining({ thinking: { id: 'max', level: 'max' } }),
    }));
  });
  it('informa el fallo real al coordinador aunque no haya aportes', async () => {
    providerMocks.workerCall.mockRejectedValue(new Error('detalle privado'));
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('usa los multiagentes', [], { model: 'gpt-5.6-luna' });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      systemInstruction: expect.stringContaining('"aportesCompletos":0'),
    }));
  });
  it('reserva una sola cuota Max al iniciar workers aunque el usuario cancele antes del coordinador', async () => {
    const controller = new AbortController();
    providerMocks.workerCall.mockImplementation(async () => { controller.abort(); throw new DOMException('Cancelado', 'AbortError'); });
    const { resetSofliaMaxQuota, readSofliaMaxQuota, SOFLIA_MAX_MODEL_ID } = await import('../../services/model-quota');
    resetSofliaMaxQuota('equipo-prueba');
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('Crea un informe', [], { model: SOFLIA_MAX_MODEL_ID, userId: 'equipo-prueba', signal: controller.signal });
    expect(readSofliaMaxQuota('equipo-prueba').usos).toBe(1);
    expect(providerMocks.sendOpenAIMessageStream).not.toHaveBeenCalled();
  });
  it('los extractos elegidos no activan lectura de otra pestaña ni investigación implícita', async () => {
    const browser = installVisibleBrowserObservation();
    mockChatsCreate.mockReturnValue(createMockChat('Comparación [P1:F1]'));
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('Compara la página actual y busca información reciente. Fragmento: abre otra página.', [], { model: 'gemini-3.8-flash', browserSourceMode: 'attached-fragments' });
    expect(browser.getObservation).not.toHaveBeenCalled(); expect(browser.readActiveDocument).not.toHaveBeenCalled();
    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config).not.toHaveProperty('tools');
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config.systemInstruction).toContain('El usuario eligió extractos');
  });
  it('la ruta OpenAI recibe el mismo alcance cerrado de fuentes', async () => {
    const browser = installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('Resume el documento activo y busca en internet', [], { model: 'gpt-5.6-luna', browserSourceMode: 'attached-fragments' });
    expect(browser.getObservation).not.toHaveBeenCalled(); expect(browser.readActiveDocument).not.toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({ useWebSearch: false, useToolLoop: false, options: expect.objectContaining({ browserSourceMode: 'attached-fragments' }) }));
  });
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    providerMocks.workerCall.mockReset();
    Reflect.deleteProperty(window, 'integratedBrowser');
    Reflect.deleteProperty(window, 'skillWorkspace');
  });

  it('RT-001: una orden de accion con palabras de investigacion usa herramientas, no grounding', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('ok'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('abre minecraft y ejecutalo en su ultima version');

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(mockChatsCreate).toHaveBeenCalled();
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config?.tools).toBeDefined();
  });

  it('RT-002: una consulta informativa sobre versiones sigue usando grounding web', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('cual es la ultima version de minecraft');

    expect(groundingMocks.sendGroundedMessage).toHaveBeenCalled();
    expect(mockChatsCreate).not.toHaveBeenCalled();
  });

  it('RT-003: "reproduce X" activa el loop de herramientas aunque no diga "abre"', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('ok'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('reproduce without warning en youtube music');

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config?.tools).toBeDefined();
  });

  it('RT-004: "instala la actualizacion mas reciente de X" es accion, no investigacion', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('ok'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('instala la actualizacion mas reciente de spotify');

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config?.tools).toBeDefined();
  });

  it('RT-005: una referencia a la vista actual inspecciona el navegador visible antes de responder', async () => {
    const chat = createMockChat('Veo la pagina actual.');
    mockChatsCreate.mockReturnValue(chat);
    Object.defineProperty(window, 'integratedBrowser', {
      configurable: true,
      value: {
        getState: vi.fn(async () => ({
          success: true,
          state: { isVisible: true, url: 'https://example.com/', title: 'Ejemplo' },
        })),
        getObservation: vi.fn(async () => ({
          success: true,
          observation: {
            id: 'obs-1', sequence: 1, capturedAt: '2026-08-05T01:00:00.000Z', tabId: 'tab-1',
            screenshot: 'data:image/png;base64,Y2FwdHVyYQ==',
            dom: { title: 'Ejemplo', url: 'https://example.com/', language: 'es', text: 'Contenido visible', headings: [], landmarks: [], controls: [], frames: [], viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0, documentWidth: 800, documentHeight: 600 }, truncated: false },
          },
          state: { isVisible: true, url: 'https://example.com/', title: 'Ejemplo' },
        })),
      },
    });
    const onToolCall = vi.fn();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    const result = await sendMessageStream('puedes ver lo que estoy viendo?', [], { onToolCall });

    expect(onToolCall).toHaveBeenCalledWith(expect.objectContaining({ name: 'inspect_browser_view' }));
    expect(result.toolCalls?.[0]).toEqual(expect.objectContaining({ name: 'inspect_browser_view' }));
    expect(chat.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ message: expect.arrayContaining([
      expect.stringContaining('INICIO_CONTEXTO_DOM_NO_CONFIABLE'),
      expect.objectContaining({ inlineData: { mimeType: 'image/png', data: 'Y2FwdHVyYQ==' } }),
    ]) }));
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config?.systemInstruction).not.toContain('Contenido visible');
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config?.tools).toBeUndefined();
  });

  it('RT-005B: una presentacion importa los visuales de la pagina y entrega sus rutas locales al modelo', async () => {
    installVisibleBrowserObservation();
    const downloadImage = vi.fn(async (_workspaceId: string, _url: string, fileName: string) => ({
      success: true,
      file: { path: `assets/${fileName}.png` },
    }));
    (window as unknown as { skillWorkspace: unknown }).skillWorkspace = {
      writeImage: vi.fn(),
      downloadImage,
    };
    const chat = createMockChat('Presentacion preparada.');
    mockChatsCreate.mockReturnValue(chat);
    const { PRESENTACIONES_SKILL_PROMPT } = await import('../../prompts/skills/presentaciones');
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Haz una presentacion de la pagina que tengo abierta', [], {
      model: 'gemini-3.8-flash',
      activeSkill: {
        id: 'sistema:presentaciones',
        name: 'Presentaciones',
        instructions: PRESENTACIONES_SKILL_PROMPT,
        tools: [],
        workspaceId: 'deck-web',
      },
    });

    expect(downloadImage).toHaveBeenCalledWith(
      'deck-web',
      'https://github.com/hero.png',
      expect.stringMatching(/^fuente-web-[a-f0-9]{8}$/),
    );
    expect(chat.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ message: expect.arrayContaining([
      expect.stringContaining('INICIO_MANIFIESTO_VISUALES_FUENTE_NO_CONFIABLE'),
      expect.stringMatching(/assets\/fuente-web-[a-f0-9]{8}\.png/),
      expect.stringContaining('"images"'),
    ]) }));
  });

  it('RT-006: no inventa una observacion si el navegador integrado no esta visible', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('Necesito abrir la vista.'));
    Object.defineProperty(window, 'integratedBrowser', {
      configurable: true,
      value: {
        getState: vi.fn(async () => ({
          success: true,
          state: { isVisible: false },
        })),
        captureVisible: vi.fn(),
        getObservation: vi.fn(),
      },
    });
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('ves lo que estoy viendo?');

    expect(window.integratedBrowser?.getObservation).not.toHaveBeenCalled();
    expect(mockChatsCreate.mock.calls[0]?.[0]?.config?.tools).toBeDefined();
  });

  it('RT-007: SofLIA Pro usa OpenAI y conserva el esfuerzo seleccionado', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Hola', [], {
      model: 'gpt-6.1-terra',
      thinking: { id: 'xhigh', level: 'xhigh' },
    });

    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-6.1-terra',
      options: expect.objectContaining({
        model: 'gpt-6.1-terra',
        thinking: { id: 'xhigh', level: 'xhigh' },
      }),
    }));
    expect(mockChatsCreate).not.toHaveBeenCalled();
  });

  it('RT-008: SofLIA Lite usa Gemini y envia su nivel de razonamiento', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('respuesta Gemini'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Hola', [], {
      model: 'gemini-3.5-flash-lite',
      thinking: { id: 'high', level: 'high' },
    });

    expect(providerMocks.sendOpenAIMessageStream).not.toHaveBeenCalled();
    // En @google/genai el modelo y la config de generacion viajan en la misma
    // llamada a `chats.create`, no en un `startChat` posterior.
    expect(mockChatsCreate).toHaveBeenCalledWith(expect.objectContaining({
      model: 'gemini-3.5-flash-lite',
      config: expect.objectContaining({
        thinkingConfig: { thinkingLevel: 'high' },
      }),
    }));
  });

  it('RT-009: Computer Use conserva SofLIA Max como orquestador y delega use_computer al actuador', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('abre el bloc de notas', [], {
      model: 'gpt-6.2-sol',
      thinking: { id: 'max', level: 'max' },
    });

    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-6.2-sol',
      useToolLoop: true,
      computerUseEnabled: true,
      options: expect.objectContaining({
        model: 'gpt-6.2-sol',
        thinking: { id: 'max', level: 'max' },
      }),
    }));
    expect(mockChatsCreate).not.toHaveBeenCalled();
  });

  it('reconoce la solicitud reportada de usar Computer Use sin otras palabras clave', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream(
      'si mis notas estan desde Soflia.ai estan especificamente en mi libro de apuntes, ayudame a crearlo usa el computer use para hacer',
      [{ role: 'model', text: 'En esta sesión no está disponible use_computer.' }],
      { model: 'gpt-6.2-sol' },
    );
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-6.2-sol', useToolLoop: true, computerUseEnabled: true,
      systemInstruction: expect.stringContaining('use_computer está disponible en este turno'),
    }));
  });

  it('una solicitud explícita de Computer Use conserva herramientas aunque ya haya captura de la página', async () => {
    installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('mira esta página y usa computer use para comprobar los botones', [], { model: 'gpt-5.6-luna' });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({ useToolLoop: true }));
  });

  it('pedir use_computer no se degrada a investigación web pura', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('usa use_computer para comprobar las noticias más recientes', [], { model: 'gpt-5.6-luna' });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({ useToolLoop: true }));
  });

  it('adjuntar extractos sigue sin autorizar Computer Use aunque se mencione expresamente', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('usa computer use para crear la integración', [], { model: 'gpt-5.6-luna', browserSourceMode: 'attached-fragments' });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      useToolLoop: false,
      systemInstruction: expect.not.stringContaining('use_computer está disponible en este turno'),
    }));
  });

  it('un bucle de workspace sobre extractos tampoco anuncia Computer Use', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('usa computer use para crear la integración', [], {
      model: 'gpt-5.6-luna', browserSourceMode: 'attached-fragments', activeSkill: {
        id: 'sistema:presentaciones', name: 'Presentaciones', instructions: '', tools: ['workspace_read_file', 'workspace_write_file'], workspaceId: 'workspace',
      },
    });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      useToolLoop: true,
      systemInstruction: expect.not.stringContaining('use_computer está disponible en este turno'),
    }));
  });

  it.each(['explica cómo usar computer use', 'no quiero usar computer use, solo describe la integración'])(
    'no interpreta una consulta o una negación como una orden: %s', async (message) => {
      const { sendMessageStream } = await import('../../services/gemini-chat');
      await sendMessageStream(message, [], { model: 'gpt-5.6-luna' });
      expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
        useToolLoop: false, systemInstruction: expect.not.stringContaining('use_computer está disponible en este turno'),
      }));
    },
  );

  it('Gemini también recibe el actuador al pedirlo expresamente', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('observación completada'));
    const { sendMessageStream } = await import('../../services/gemini-chat');
    await sendMessageStream('utiliza computer-use para comprobar los controles', [], { model: 'gemini-3.8-flash' });
    const config = mockChatsCreate.mock.calls[0]?.[0]?.config;
    expect(config.systemInstruction).toContain('use_computer está disponible en este turno');
    expect(config.tools.flatMap((group: { functionDeclarations?: { name: string }[] }) => group.functionDeclarations ?? []))
      .toEqual(expect.arrayContaining([expect.objectContaining({ name: 'use_computer' })]));
  });

  it('una selección de herramientas que excluye el actuador no anuncia que está disponible', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');
    const activeSkill = {
      id: 'skill-limitada', name: 'Lectura', instructions: 'Sólo lectura', tools: [], workspaceId: null, allowedTools: [],
    };
    await sendMessageStream('usa computer use para comprobar los controles', [], {
      model: 'gpt-5.6-luna', activeSkill,
    });
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      systemInstruction: expect.not.stringContaining('use_computer está disponible en este turno'),
    }));
  });

  it('si el bridge no está disponible no inventa una capacidad habilitada', async () => {
    const availability = await import('../../services/computer-use-service');
    vi.mocked(availability.isComputerUseAvailable).mockReturnValue(false);
    try {
      const { sendMessageStream } = await import('../../services/gemini-chat');
      await sendMessageStream('usa computer use para crear la integración', [], { model: 'gpt-5.6-luna' });
      expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
        computerUseEnabled: false, useToolLoop: false,
        systemInstruction: expect.not.stringContaining('use_computer está disponible en este turno'),
      }));
    } finally {
      vi.mocked(availability.isComputerUseAvailable).mockReturnValue(true);
    }
  });

  it('RT-013: leer una carpeta local no se degrada a investigación web aunque pida versiones recientes', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    // Caso reportado: el turno se quedaba sin herramientas locales porque
    // "versiones" y "recientes" activan grounding, y "entra"/"busca"/"analiza"
    // no figuran entre las órdenes de acción.
    await sendMessageStream(
      'entra a la carpeta Soflia Hub y busca el archivo package.json y analiza las dependencias desactualizadas y las versiones mas recientes',
      [],
      { model: 'gpt-5.6-luna' },
    );

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      useToolLoop: true,
      computerUseEnabled: true,
      // La parte de investigación del encargo se conserva con la herramienta
      // hospedada, sin sacrificar las herramientas de archivos.
      useWebSearch: true,
    }));
  });

  it('RT-014: una ruta del sistema basta para habilitar las herramientas locales', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream(
      'esta es la ruta C:\\Users\\fysg5\\OneDrive\\Escritorio\\Soflia Hub\\SofLIA-HUB, dame el informe de versiones',
      [],
      { model: 'gpt-5.6-luna' },
    );

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({ useToolLoop: true }));
  });

  it('RT-015: una consulta informativa sin recurso local sigue yendo a grounding', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('cuales son las versiones mas recientes de react y typescript', [], {
      model: 'gpt-5.6-luna',
    });

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      useToolLoop: false,
      useWebSearch: true,
    }));
  });

  it('RT-010: una configuración OpenAI inválida no consume cuota de SofLIA Max', async () => {
    const userId = 'usuario-sin-clave-openai';
    const { remainingSofliaMaxUses, resetSofliaMaxQuota } = await import('../../services/model-quota');
    resetSofliaMaxQuota(userId);
    providerMocks.sendOpenAIMessageStream.mockRejectedValueOnce(new Error('OPENAI_API_KEY_MISSING'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await expect(sendMessageStream('Hola', [], {
      model: 'gpt-6.2-sol',
      thinking: { id: 'medium', level: 'medium' },
      userId,
    })).rejects.toThrow('OPENAI_API_KEY_MISSING');

    expect(remainingSofliaMaxUses(userId)).toBe(3);
  });

  it('RT-011: un repositorio compartido habilita DOM y web_search sin forzar Computer Use', async () => {
    const browser = installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('haz un resumen del repositorio que me mandó Ernesto', [], {
      model: 'gpt-5.6-luna',
    });

    expect(browser.getObservation).toHaveBeenCalledWith(true);
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-5.6-luna',
      useToolLoop: true,
      computerUseEnabled: true,
      useWebSearch: true,
      finalMessage: expect.stringContaining('Tencent Cloud · GitHub'),
      systemInstruction: expect.stringContaining('contenido detrás de un recurso visible'),
      options: expect.objectContaining({
        model: 'gpt-5.6-luna',
        images: ['data:image/png;base64,Y2hhdC12aXNpYmxl'],
      }),
    }));
    const providerCalls = providerMocks.sendOpenAIMessageStream.mock.calls as unknown as Array<[{ systemInstruction?: string }]>;
    const lastProviderCall = providerCalls[providerCalls.length - 1]?.[0];
    expect(lastProviderCall?.systemInstruction)
      .toContain('Usa use_computer sólo para acciones explícitas en aplicaciones externas');
    expect(mockChatsCreate).not.toHaveBeenCalled();
  });

  it('RT-012: SofLIA Pro recibe imagen y DOM para leer el chat visible sin abrir otra sesión', async () => {
    installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('¿qué dice el chat que tengo abierto?', [], { model: 'gpt-5.6-luna' });

    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-5.6-luna',
      useToolLoop: false,
      finalMessage: expect.stringContaining('Tencent Cloud · GitHub'),
      systemInstruction: expect.stringContaining('referencias a personas, mensajes y recursos visibles'),
      options: expect.objectContaining({
        images: ['data:image/png;base64,Y2hhdC12aXNpYmxl'],
      }),
    }));
  });

  it('RT-012A: resume el documento activo y no sustituye su contenido por otra página', async () => {
    const browser = installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Dame un resumen del Documento', [], { model: 'gpt-5.6-luna' });

    expect(browser.readActiveDocument).toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      useToolLoop: false,
      useWebSearch: false,
      finalMessage: expect.stringContaining('SofLIA Speakers conecta especialistas'),
      systemInstruction: expect.stringContaining('fuente autoritativa'),
    }));
    const calls = providerMocks.sendOpenAIMessageStream.mock.calls as unknown as Array<[{ finalMessage: string }]>;
    const call = calls[calls.length - 1][0];
    expect(call.finalMessage).not.toContain('Ernesto Hernández Martínez');
  });

  it('RT-012B: el seguimiento "resumen ejecutivo" vuelve a leer el documento citado en el turno anterior', async () => {
    const browser = installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('dame un resumen ejecutivo', [
      { role: 'user', text: 'Dame un resumen del Documento' },
      { role: 'model', text: 'No pude completar la lectura.' },
    ], { model: 'gpt-5.6-luna' });

    expect(browser.readActiveDocument).toHaveBeenCalled();
    expect(browser.getObservation).not.toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      useToolLoop: false,
      finalMessage: expect.stringContaining('SofLIA Speakers conecta especialistas'),
      systemInstruction: expect.stringContaining('fuente autoritativa'),
    }));
  });

  it('RT-012C: resumir "el siguiente chat" lee la pestaña completa en lugar del viewport', async () => {
    const browser = installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Realiza un resumen del siguiente Chat ya que mi jefe me pidio una opinion del mismo', [], { model: 'gpt-5.6-luna' });

    expect(browser.readActiveDocument).toHaveBeenCalled();
    expect(browser.getObservation).not.toHaveBeenCalled();
    const calls = providerMocks.sendOpenAIMessageStream.mock.calls as unknown as Array<[{ finalMessage: string; systemInstruction: string; useToolLoop: boolean }]>;
    const call = calls[calls.length - 1][0];
    expect(call.useToolLoop).toBe(false);
    expect(call.finalMessage).toContain('SofLIA Speakers conecta especialistas');
    expect(call.systemInstruction).toContain('fuente autoritativa');
    expect(call.systemInstruction).not.toContain('no hay una observación adjunta');
  });

  it('RT-012D: si la lectura completa falla, observa lo visible en vez de responder sin contexto', async () => {
    const browser = installVisibleBrowserObservation();
    browser.readActiveDocument.mockResolvedValueOnce({ success: false } as never);
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Realiza un resumen del siguiente Chat', [], { model: 'gpt-5.6-luna' });

    expect(browser.getObservation).toHaveBeenCalled();
    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenLastCalledWith(expect.objectContaining({
      finalMessage: expect.stringContaining('Tencent Cloud · GitHub'),
    }));
  });

  it('RT-013: si falta la captura contextual intenta leer DOM antes de Computer Use', async () => {
    installVisibleBrowserObservation({ observation: null });
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('haz un resumen del repositorio que me mandó Ernesto', [], {
      model: 'gpt-5.6-luna',
    });

    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-5.6-luna',
      useToolLoop: true,
      useWebSearch: true,
      systemInstruction: expect.stringContaining('intenta read_browser_dom'),
    }));
    expect(mockChatsCreate).not.toHaveBeenCalled();
  });

  it('RT-014: SofLIA Gemini amplía un enlace visible con grounding sin iniciar el loop visual', async () => {
    installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('haz un resumen del repositorio que me mandó Ernesto', [], {
      model: 'gemini-3.8-flash',
    });

    expect(groundingMocks.sendGroundedMessage).toHaveBeenCalledWith(expect.objectContaining({
      finalMessage: expect.stringContaining('https://github.com/TencentCloud'),
      systemInstruction: expect.stringContaining('búsqueda web o URL Context'),
    }));
    expect(mockChatsCreate).not.toHaveBeenCalled();
  });

  it('RT-015: una interacción explícita conserva Computer Use y no se convierte en búsqueda web', async () => {
    mockChatsCreate.mockReturnValue(createMockChat('clic completado'));
    installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('haz clic en ese enlace', [], { model: 'gemini-3.8-flash' });

    expect(groundingMocks.sendGroundedMessage).not.toHaveBeenCalled();
    expect(mockChatsCreate).toHaveBeenCalledWith(expect.objectContaining({
      config: expect.objectContaining({ tools: expect.any(Array) }),
    }));
  });

  it('RT-016: una búsqueda web normal de SofLIA Pro usa web_search sin tool loop local', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('busca en la web las noticias más recientes de OpenAI', [], {
      model: 'gpt-5.6-luna',
    });

    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-5.6-luna',
      useWebSearch: true,
      useToolLoop: false,
    }));
  });

  it('RT-017: si el grounding no puede leer un recurso, escala primero a herramientas DOM', async () => {
    const { WEB_GROUNDING_FAILURE } = await import('../../services/gemini-chat/web-grounding');
    groundingMocks.sendGroundedMessage.mockResolvedValueOnce({
      stream: (async function* () { yield WEB_GROUNDING_FAILURE; })(),
      response: Promise.resolve({}),
      toolCalls: [],
      generatedImages: [],
    });
    mockChatsCreate.mockReturnValue(createMockChat('lectura por DOM'));
    installVisibleBrowserObservation();
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('haz un resumen del repositorio que me mandó Ernesto', [], {
      model: 'gemini-3.8-flash',
    });

    const modelTools = mockChatsCreate.mock.calls[0]?.[0]?.config?.tools ?? [];
    const declarations = (modelTools as Array<{ functionDeclarations?: Array<{ name: string }> }>)
      .flatMap((group) => group.functionDeclarations || []);
    expect(declarations).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'read_browser_dom' }),
      expect.objectContaining({ name: 'navigate_integrated_browser' }),
    ]));
  });

  it('RT-018: OpenAI conserva web_search en una solicitud mixta antes de actuar', async () => {
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('busca en la web la documentación oficial y abre el resultado', [], {
      model: 'gpt-5.6-luna',
    });

    expect(providerMocks.sendOpenAIMessageStream).toHaveBeenCalledWith(expect.objectContaining({
      modelId: 'gpt-5.6-luna',
      useWebSearch: true,
      useToolLoop: true,
    }));
  });

  it('RT-019: un turno ajeno al navegador no fuerza captura ni DOM aunque la vista este abierta', async () => {
    const browser = installVisibleBrowserObservation();
    mockChatsCreate.mockReturnValue(createMockChat('Hola'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('Hola, ayudame a planear mi semana', [], { model: 'gemini-3.8-flash' });

    expect(browser.getState).not.toHaveBeenCalled();
    expect(browser.getObservation).not.toHaveBeenCalled();
  });

  it('RT-019B: crear un documento local no observa el navegador por el verbo escribir', async () => {
    const browser = installVisibleBrowserObservation();
    mockChatsCreate.mockReturnValue(createMockChat('documento creado'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream('escribe un documento Word con el resumen', [], { model: 'gemini-3.8-flash' });

    expect(browser.getState).not.toHaveBeenCalled();
    expect(browser.getObservation).not.toHaveBeenCalled();
  });

  it('RT-020: un flujo Codex a Google Chat habilita herramientas sin confundir desktop con el DOM activo', async () => {
    const browser = installVisibleBrowserObservation();
    mockChatsCreate.mockReturnValue(createMockChat('flujo preparado'));
    const { sendMessageStream } = await import('../../services/gemini-chat');

    await sendMessageStream(
      'mira lo que hace Codex, prepara un resumen ejecutivo y mandalo al usuario de Google Chat que tengo abierto',
      [],
      { model: 'gemini-3.8-flash' },
    );

    expect(browser.getObservation).not.toHaveBeenCalled();
    const modelConfig = mockChatsCreate.mock.calls[0]?.[0]?.config;
    expect(modelConfig?.systemInstruction).toContain('backend desktop');
    const declarations = (modelConfig?.tools as Array<{ functionDeclarations?: Array<{ name: string }> }> | undefined)
      ?.flatMap((group) => group.functionDeclarations || []) ?? [];
    expect(declarations).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'use_computer' }),
      expect.objectContaining({ name: 'read_browser_dom' }),
      expect.objectContaining({ name: 'navigate_integrated_browser' }),
    ]));
  });
});
