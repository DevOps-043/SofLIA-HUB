import { describe, expect, it, vi, beforeEach } from 'vitest';

const openAiMocks = vi.hoisted(() => ({ create: vi.fn() }));
const dispatch = vi.hoisted(() => ({ execute: vi.fn() }));

vi.mock('../../services/openai-chat/client', () => ({
  getOpenAI: async () => ({ responses: { create: openAiMocks.create } }),
}));

vi.mock('../../services/gemini-chat/tool-dispatch', () => ({
  isKnownGeminiTool: () => true,
  executeGeminiToolCall: dispatch.execute,
}));

const { sendOpenAIMessageStream } = await import('../../services/openai-chat/send-message-stream');

/**
 * Un turno que construye una presentacion no es un turno de chat: escribe
 * varios archivos y cada iteracion reenvia todo lo hecho hasta entonces. Esta
 * suite cubre lo que hacia que ese turno muriera en vez de terminar.
 */

/** Respuesta con una llamada a herramienta y sin texto visible. */
function toolCallStream(name: string, args: Record<string, unknown>, callId = 'call-1') {
  return (async function* () {
    yield {
      type: 'response.output_item.done',
      item: { type: 'function_call', name, call_id: callId, arguments: JSON.stringify(args) },
    };
    yield { type: 'response.completed', response: { usage: { total_tokens: 10 } } };
  })();
}

function textStream(text: string) {
  return (async function* () {
    yield { type: 'response.output_text.delta', delta: text };
    yield { type: 'response.completed', response: { usage: { total_tokens: 10 } } };
  })();
}

type ItemReenviado = { type?: string; arguments?: string };

/** Localiza la llamada replicada en el `input` de la peticion numero `indice`. */
function llamadaReenviada(indice: number): ItemReenviado | undefined {
  const enviado = (openAiMocks.create.mock.calls[indice]?.[0]?.input ?? []) as ItemReenviado[];
  return enviado.find((item) => item?.type === 'function_call');
}

async function collect(stream: AsyncIterable<string>): Promise<string> {
  let out = '';
  for await (const chunk of stream) out += chunk;
  return out;
}

function params(overrides: Record<string, unknown> = {}) {
  return {
    modelId: 'gpt-5.6-luna',
    finalMessage: 'genera la presentacion',
    systemInstruction: 'Eres SofLIA.',
    conversationHistory: [],
    useToolLoop: true,
    computerUseEnabled: false,
    useWebSearch: false,
    options: {
      activeSkill: {
        id: 'sistema:presentaciones',
        name: 'Presentaciones',
        instructions: 'Genera la presentacion.',
        tools: ['workspace_write_file', 'workspace_read_file'],
        workspaceId: 'ws-1',
      },
    },
    ...overrides,
  } as Parameters<typeof sendOpenAIMessageStream>[0];
}

describe('turno de OpenAI con espacio de trabajo', () => {
  it('guarda búsqueda y evaluaciones en actividad, y separa el avance del resultado de Terra', async () => {
    openAiMocks.create.mockReturnValueOnce((async function* () {
      yield { type: 'response.output_text.delta', delta: 'Identificaré el modelo.' };
      yield { type: 'response.output_item.added', item: { id: 'ws_fuente', type: 'web_search_call', status: 'in_progress' } };
      yield { type: 'response.output_item.done', item: { id: 'ws_fuente', type: 'web_search_call', status: 'completed' } };
      yield { type: 'response.output_item.done', item: { type: 'function_call', name: 'inspect_browser_downloads', call_id: 'dl', arguments: '{}' } };
      yield { type: 'response.completed', response: {} };
    })()).mockReturnValueOnce(textStream('## Resultado parcial\n\nDescargué un paquete verificado.'));
    dispatch.execute.mockResolvedValueOnce({ functionResponse: { name: 'inspect_browser_downloads',
      response: { success: true, completed: true, download: { savedPath: 'paquete.exe' } } } });
    const onActivity = vi.fn();
    const result = await sendOpenAIMessageStream(params({
      modelId: 'gpt-6.1-terra', computerActionTurn: true, driverReview: true, useWebSearch: true,
      options: { onActivity, driverInventory: { success: true } },
    }));
    expect(await collect(result.stream)).toBe('Descargué un paquete verificado.');
    expect(onActivity).toHaveBeenCalledWith({ id: 'ws_fuente', kind: 'tool', name: 'web_research', status: 'completed' });
    expect(onActivity).toHaveBeenCalledWith(expect.objectContaining({ name: 'evaluate', status: 'completed' }));
  });

  it('el alcance de extractos omite herramientas hospedadas y conserva sólo archivos del workspace', async () => {
    openAiMocks.create.mockReturnValueOnce(textStream('Comparación [P1:F1]'));
    const input = params();
    input.options = { ...input.options, browserSourceMode: 'attached-fragments' };
    input.useWebSearch = true;
    const result = await sendOpenAIMessageStream(input);
    await collect(result.stream);
    const names = openAiMocks.create.mock.calls[0][0].tools.map((tool: { type: string; name?: string }) => tool.name ?? tool.type);
    expect(names).toEqual(['workspace_read_file', 'workspace_write_file']);
    expect(dispatch.execute).not.toHaveBeenCalled();
  });

  it('Sol recibe use_computer y reenvía al modelo el resultado real del ejecutor', async () => {
    openAiMocks.create
      .mockReturnValueOnce(toolCallStream('use_computer', { task: 'Observa la página sin modificar datos', backend: 'browser' }))
      .mockReturnValueOnce(textStream('Observación completada.'));
    dispatch.execute.mockResolvedValueOnce({ functionResponse: {
      name: 'use_computer', response: { success: true, outcome: { estado: 'completada', mensaje: 'Página observada' } },
    } });
    const input = params({ modelId: 'gpt-6.2-sol', computerUseEnabled: true, options: { thinking: { id: 'high', level: 'high' } } });
    const result = await sendOpenAIMessageStream(input);
    await expect(collect(result.stream)).resolves.toBe('Observación completada.');
    expect(openAiMocks.create.mock.calls[0][0]).toMatchObject({
      model: 'gpt-6.2-sol', reasoning: { effort: 'high' },
      tools: expect.arrayContaining([expect.objectContaining({ type: 'function', name: 'use_computer' })]),
    });
    expect(dispatch.execute).toHaveBeenCalledWith('use_computer',
      { task: 'Observa la página sin modificar datos', backend: 'browser' }, expect.anything(), expect.any(Array), expect.any(Array));
    expect(openAiMocks.create.mock.calls[1][0].input).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'function_call_output', call_id: 'call-1', output: expect.stringContaining('Página observada') }),
    ]));
  });
  beforeEach(() => {
    openAiMocks.create.mockReset();
    dispatch.execute.mockReset();
    dispatch.execute.mockResolvedValue({ functionResponse: { name: 'x', response: { success: true } } });
    (window as unknown as { skillWorkspace: unknown }).skillWorkspace = {
      getState: vi.fn().mockResolvedValue({
        success: true,
        state: { ready: true, workspace: { entryFile: 'deck.json' } },
      }),
    };
  });

  it('reintenta un 429 al abrir el stream en vez de matar el turno', async () => {
    // Antes el proveedor se llamaba a pelo: un limite por minuto —facil de
    // tocar aqui, donde cada iteracion reenvia el contexto entero— terminaba
    // el turno con "capacidad temporal" y la presentacion a medias.
    openAiMocks.create
      .mockRejectedValueOnce(new Error('[429] Rate limit reached for tokens per min'))
      .mockReturnValueOnce(textStream('Listo.'));

    const result = await sendOpenAIMessageStream(params());

    await expect(collect(result.stream)).resolves.toContain('Listo.');
    expect(openAiMocks.create).toHaveBeenCalledTimes(2);
  }, 20_000);

  it('reintenta un 429 que llega leyendo el stream, no al abrirlo', async () => {
    // Es el caso real: `create` resuelve bien y el limite por minuto aparece
    // consumiendo los eventos. Un reintento alrededor de la apertura no lo veia.
    const rotoAMitad = (async function* () {
      yield { type: 'response.created' };
      throw new Error('429 Rate limit reached ... Please try again in 1.049s');
    })();
    openAiMocks.create
      .mockReturnValueOnce(rotoAMitad)
      .mockReturnValueOnce(textStream('Presentacion lista.'));

    const result = await sendOpenAIMessageStream(params());

    await expect(collect(result.stream)).resolves.toContain('Presentacion lista.');
    expect(openAiMocks.create).toHaveBeenCalledTimes(2);
  }, 20_000);

  it('no reintenta si ya emitio texto en pantalla', async () => {
    const conTextoYFallo = (async function* () {
      yield { type: 'response.output_text.delta', delta: 'Voy a preparar la portada' };
      throw new Error('429 Rate limit reached');
    })();
    openAiMocks.create.mockReturnValueOnce(conTextoYFallo);

    const result = await sendOpenAIMessageStream(params());
    const texto = await collect(result.stream);

    // Repetir el intento reimprimiria lo ya escrito: se anexa el aviso.
    expect(texto).toContain('Voy a preparar la portada');
    expect(openAiMocks.create).toHaveBeenCalledTimes(1);
  });

  it('no reintenta un error que no es transitorio', async () => {
    openAiMocks.create.mockRejectedValue(new Error('invalid_request: unknown parameter'));

    const result = await sendOpenAIMessageStream(params());

    await expect(collect(result.stream)).rejects.toThrow(/invalid_request/);
    expect(openAiMocks.create).toHaveBeenCalledTimes(1);
  });

  it('deja de reenviar el contenido ya escrito en las iteraciones siguientes', async () => {
    const html = `<!doctype html>${'<section>diapositiva</section>'.repeat(400)}`;
    openAiMocks.create
      .mockReturnValueOnce(toolCallStream('workspace_write_file', { path: 'index.html', content: html }))
      .mockReturnValueOnce(textStream('Presentacion lista.'));

    const result = await sendOpenAIMessageStream(params());
    await collect(result.stream);

    const llamada = llamadaReenviada(1);
    expect(llamada).toBeTruthy();
    // La ruta sigue ahi —el modelo debe saber que escribio— pero el documento
    // entero ya no viaja otra vez en cada peticion.
    expect(llamada?.arguments).toContain('index.html');
    expect(llamada?.arguments).not.toContain('<section>diapositiva</section>');
    expect(llamada?.arguments).toContain('omitido del contexto');
  });

  it('conserva intactos los argumentos pequenos', async () => {
    openAiMocks.create
      .mockReturnValueOnce(toolCallStream('workspace_read_file', { path: 'index.html' }))
      .mockReturnValueOnce(textStream('Leido.'));

    const result = await sendOpenAIMessageStream(params());
    await collect(result.stream);

    expect(JSON.parse(llamadaReenviada(1)?.arguments ?? '{}')).toEqual({ path: 'index.html' });
  });

  it('adjunta la captura como imagen y no como texto en la salida de la herramienta', async () => {
    const png = `data:image/png;base64,${'A'.repeat(200_000)}`;
    dispatch.execute.mockResolvedValue({
      functionResponse: { name: 'take_screenshot', response: { success: true } },
      images: [png],
    });
    openAiMocks.create
      .mockReturnValueOnce(toolCallStream('take_screenshot', {}))
      .mockReturnValueOnce(textStream('Veo la pantalla.'));

    const result = await sendOpenAIMessageStream(params());
    await collect(result.stream);

    const enviado = (openAiMocks.create.mock.calls[1]?.[0]?.input ?? []) as Array<Record<string, unknown>>;
    const salida = enviado.find((item) => item?.type === 'function_call_output');
    const imagen = enviado.find(
      (item) => item?.role === 'user'
        && Array.isArray(item.content)
        && (item.content as Array<{ type?: string }>).some((parte) => parte?.type === 'input_image'),
    );

    // Base64 dentro del JSON de la salida es lo que pedia 399 008 tokens.
    expect(String(salida?.output)).not.toContain('AAAA');
    expect(imagen).toBeTruthy();
  });

  it('descarta las capturas antiguas y conserva las recientes', async () => {
    const png = (marca: string) => `data:image/png;base64,${marca.repeat(50)}`;
    let paso = 0;
    dispatch.execute.mockImplementation(async () => {
      paso += 1;
      return {
        functionResponse: { name: 'take_screenshot', response: { success: true, paso } },
        images: [png(String.fromCharCode(64 + paso))],
      };
    });
    openAiMocks.create.mockImplementation(() => toolCallStream('take_screenshot', {}));

    const result = await sendOpenAIMessageStream(params());
    await collect(result.stream);

    const llamadas = openAiMocks.create.mock.calls;
    const ultima = (llamadas[llamadas.length - 1]?.[0]?.input ?? []) as Array<Record<string, unknown>>;
    const vivas = ultima.filter(
      (item) => item?.role === 'user'
        && Array.isArray(item.content)
        && (item.content as Array<{ type?: string }>).some((parte) => parte?.type === 'input_image'),
    );

    // Una pantalla de hace ocho acciones ya no describe nada cierto, pero
    // seguiria pagando su costo en cada peticion del turno. El limite son tres
    // vivas al preparar cada peticion, mas la que se adjunta despues de la
    // ultima: lo que importa es que no crezca con las iteraciones.
    expect(paso).toBeGreaterThan(10);
    expect(vivas.length).toBeLessThanOrEqual(4);
    expect(ultima.some((item) => typeof item?.content === 'string' && item.content.includes('se descarto por antigua'))).toBe(true);
  }, 20_000);

  it('recorta los resultados de herramienta antiguos para que el turno quepa', async () => {
    // Lo que agotaba los 200 000 tokens por minuto: leer una pagina, descargar
    // un documento y listar carpetas deja resultados grandes que se reenviaban
    // integros en cada iteracion.
    const documento = 'contenido del documento '.repeat(20_000);
    dispatch.execute.mockResolvedValue({
      functionResponse: { name: 'read_file', response: { success: true, content: documento } },
    });
    openAiMocks.create.mockImplementation(() => toolCallStream('read_file', { path: 'informe.docx' }));

    const result = await sendOpenAIMessageStream(params());
    await collect(result.stream);

    const llamadas = openAiMocks.create.mock.calls;
    const ultima = (llamadas[llamadas.length - 1]?.[0]?.input ?? []) as Array<Record<string, unknown>>;
    const salidas = ultima.filter((item) => item?.type === 'function_call_output');
    const recortadas = salidas.filter((item) => String(item.output).includes('omitido para que el turno quepa'));
    const intactas = salidas.filter((item) => String(item.output).includes('contenido del documento'));

    expect(recortadas.length).toBeGreaterThan(0);
    // Los mas recientes son el material con el que el modelo trabaja ahora.
    expect(intactas.length).toBeLessThanOrEqual(4);
  }, 30_000);

  it('da mas iteraciones y mas salida al turno que construye archivos', async () => {
    openAiMocks.create.mockImplementation(() => toolCallStream('workspace_write_file', { path: 'a.html', content: 'x' }));

    const conWorkspace = await sendOpenAIMessageStream(params());
    await collect(conWorkspace.stream);
    const iteracionesConWorkspace = openAiMocks.create.mock.calls.length;
    const salidaConWorkspace = openAiMocks.create.mock.calls[0]?.[0]?.max_output_tokens;

    openAiMocks.create.mockClear();
    const sinWorkspace = await sendOpenAIMessageStream(params({ options: {} }));
    await collect(sinWorkspace.stream);

    // Escribir documento, estilos, guion e imagenes no cabe en el tope de un
    // turno de chat: se quedaba a medias y respondia como si hubiera acabado.
    expect(iteracionesConWorkspace).toBeGreaterThan(openAiMocks.create.mock.calls.length);
    expect(salidaConWorkspace).toBeGreaterThan(openAiMocks.create.mock.calls[0]?.[0]?.max_output_tokens);
  }, 20_000);

  it('no acepta un listo si todavia falta deck.json y obliga a repararlo', async () => {
    const getState = vi.fn()
      .mockResolvedValueOnce({ success: true, state: { ready: false, workspace: { entryFile: 'deck.json' } } })
      .mockResolvedValueOnce({ success: true, state: { ready: true, workspace: { entryFile: 'deck.json' } } });
    (window as unknown as { skillWorkspace: unknown }).skillWorkspace = { getState };
    openAiMocks.create
      .mockReturnValueOnce(textStream('He terminado la presentacion.'))
      .mockReturnValueOnce(toolCallStream('workspace_write_file', { path: 'deck.json', content: '{"version":1}' }))
      .mockReturnValueOnce(textStream('Presentacion lista.'));

    const result = await sendOpenAIMessageStream(params());
    const text = await collect(result.stream);

    expect(text).toBe('Presentacion lista.');
    expect(text).not.toContain('He terminado');
    expect(openAiMocks.create).toHaveBeenCalledTimes(3);
    const repairInput = openAiMocks.create.mock.calls[1]?.[0]?.input as Array<{ role?: string; content?: unknown }>;
    expect(JSON.stringify(repairInput)).toContain('Continua trabajando ahora');
  });

  it('informa un cierre no verificable al agotar el presupuesto aunque haya emitido texto intermedio', async () => {
    openAiMocks.create.mockImplementation(() => (async function* () {
      yield { type: 'response.output_text.delta', delta: 'Sigo revisando. ' };
      yield {
        type: 'response.output_item.done',
        item: { type: 'function_call', name: 'read_active_document', call_id: `call-${openAiMocks.create.mock.calls.length}`, arguments: '{}' },
      };
      yield { type: 'response.completed', response: { usage: { total_tokens: 10 } } };
    })());

    const result = await sendOpenAIMessageStream(params({ options: undefined }));
    const texto = await collect(result.stream);

    expect(openAiMocks.create).toHaveBeenCalledTimes(11);
    expect(dispatch.execute).toHaveBeenCalledTimes(10);
    expect(openAiMocks.create.mock.calls[10][0].tool_choice).toBe('none');
    expect(texto).toContain('No pude completar la respuesta dentro del presupuesto de herramientas');
    expect(texto).not.toContain('He ejecutado las acciones solicitadas');
  });

  it('procesa el cierre final después de diez tandas sin ejecutar otra acción', async () => {
    for (let index = 0; index < 10; index++) {
      openAiMocks.create.mockReturnValueOnce(toolCallStream('batch_move_files', { source_directory: `origen-${index}` }, `call-${index}`));
    }
    openAiMocks.create.mockReturnValueOnce(textStream('Se movieron los documentos; quedaron dos errores pendientes.'));
    const result = await sendOpenAIMessageStream(params({ options: undefined }));
    await expect(collect(result.stream)).resolves.toContain('quedaron dos errores pendientes');
    expect(dispatch.execute).toHaveBeenCalledTimes(10);
    expect(openAiMocks.create).toHaveBeenCalledTimes(11);
    expect(openAiMocks.create.mock.calls[10][0].tool_choice).toBe('none');
  });

  it('recupera una promesa de navegación y continúa hasta verificar el archivo', async () => {
    const steps = [
      ['navigate_integrated_browser', { target: 'https://example.com' }],
      ['click_browser_element', { ref: 'dom-1', wait_for_download: true }],
      ['inspect_browser_downloads', { download_id: '1eb01ba1-65e4-4762-80f2-fa30f9000fd9', wait: true }],
      ['move_item', { source_path: 'Descargas/prueba.txt', destination_path: 'Escritorio/prueba.txt', no_overwrite: true }],
      ['get_file_info', { path: 'Escritorio/prueba.txt' }],
    ] as const;
    openAiMocks.create.mockReturnValueOnce(textStream('Buscaré el instalador y comprobaré el destino.'))
    steps.forEach(([name, args], index) => openAiMocks.create.mockReturnValueOnce(toolCallStream(name, args, `paso-${index}`)));
    openAiMocks.create.mockReturnValueOnce(textStream('El archivo quedó en el Escritorio.'));
    const result = await sendOpenAIMessageStream(params({ options: undefined, computerActionTurn: true }));
    await expect(collect(result.stream)).resolves.toBe('El archivo quedó en el Escritorio.');
    expect(dispatch.execute.mock.calls.map(([name, args]) => [name, args])).toEqual(steps);
    expect(openAiMocks.create).toHaveBeenCalledTimes(7);
  });

  it('continúa más allá de diez rondas y conserva la evidencia de descarga al recortar el DOM', async () => {
    const steps = [
      ['click_browser_element', { ref: 'paquete', wait_for_download: true }],
      ...Array.from({ length: 10 }, () => ['read_browser_dom', {}]),
      ['inspect_browser_downloads', { download_id: 'transferencia', wait: true }],
      ['move_item', { source_path: 'Descargas/prueba.txt', destination_path: 'Escritorio/prueba.txt', no_overwrite: true }],
      ['get_file_info', { path: 'Escritorio/prueba.txt' }],
    ] as Array<[string, Record<string, unknown>]>;
    steps.forEach(([name, args], index) => openAiMocks.create.mockReturnValueOnce(toolCallStream(name, args, `paso-${index}`)));
    dispatch.execute.mockImplementation(async (name) => ({ functionResponse: { name, response: {
      success: true,
      ...(name === 'click_browser_element' || name === 'read_browser_dom' ? { source: 'integrated-browser-dom', dom: { title: 'Descargas', controls: [{ ref: 'vieja' }] } } : {}),
      ...(name === 'click_browser_element' ? { downloadAttempt: { status: 'observed', candidates: [{ id: 'transferencia' }] } } : {}),
    } } }));
    openAiMocks.create.mockReturnValueOnce(textStream('Archivo verificado en el Escritorio.'));

    const result = await sendOpenAIMessageStream(params({ options: undefined, computerActionTurn: true }));
    await expect(collect(result.stream)).resolves.toBe('Archivo verificado en el Escritorio.');
    expect(dispatch.execute.mock.calls.map(([name, args]) => [name, args])).toEqual(steps);
    const lastRequest = openAiMocks.create.mock.lastCall?.[0];
    expect(lastRequest).toMatchObject({ tool_choice: 'auto', parallel_tool_calls: false });
    const firstAction = lastRequest.input.find((item: { type?: string; call_id?: string }) => item.type === 'function_call_output' && item.call_id === 'paso-0');
    expect(JSON.parse(firstAction.output)).toMatchObject({ previousPage: { title: 'Descargas' }, downloadAttempt: { candidates: [{ id: 'transferencia' }] } });
    expect(JSON.parse(firstAction.output)).not.toHaveProperty('dom');
  });

  it.each(['target', 'interaction'])('reanuda en la propia pestaña si el modelo intenta cerrar ante %s', async errorStage => {
    openAiMocks.create.mockReturnValueOnce(toolCallStream('click_browser_element', { ref: 'vieja' }))
      .mockReturnValueOnce(textStream('No pude seguir navegando.'))
      .mockReturnValueOnce(toolCallStream('read_browser_dom', {}, 'recuperar'))
      .mockReturnValueOnce(textStream('Ya pude leer la página.'));
    dispatch.execute.mockImplementationOnce(async (name, args, _options, calls) => {
      const response = { success: false, errorStage, error: 'Otro elemento cubre el control.' };
      calls.push({ name, args, result: JSON.stringify(response) });
      return { functionResponse: { name, response } };
    });
    const result = await sendOpenAIMessageStream(params({ options: undefined, computerActionTurn: true }));
    await expect(collect(result.stream)).resolves.toBe('Ya pude leer la página.');
    expect(dispatch.execute.mock.calls.map(([name]) => name)).toEqual(['click_browser_element', 'read_browser_dom']);
  });

  it('no ejecuta acciones de una generación incompleta y reintenta desde la última evidencia', async () => {
    openAiMocks.create.mockReturnValueOnce((async function* () {
      yield { type: 'response.output_item.done', item: { type: 'function_call', name: 'move_item', arguments: '{}', call_id: 'incompleta' } };
      yield { type: 'response.incomplete', response: { incomplete_details: { reason: 'max_output_tokens' } } };
    })()).mockReturnValueOnce(toolCallStream('inspect_browser_downloads', {}, 'lectura'))
      .mockReturnValueOnce(textStream('Transferencia pendiente.'));
    const result = await sendOpenAIMessageStream(params({ options: undefined, computerActionTurn: true }));
    await expect(collect(result.stream)).resolves.toBe('Transferencia pendiente.');
    expect(dispatch.execute.mock.calls.map(([name]) => name)).toEqual(['inspect_browser_downloads']);
  });

  it('explica qué falló si OpenAI termina sin texto después de un intento visual', async () => {
    openAiMocks.create.mockReturnValueOnce(toolCallStream('use_computer', { task: 'Abre un sitio' }))
      .mockReturnValueOnce(textStream(''));
    dispatch.execute.mockImplementationOnce(async (_name, _args, _options, calls) => {
      const response = { success: false, outcome: { estado: 'fallida', mensaje: 'No llegó el viewport del navegador.' } };
      calls.push({ name: 'use_computer', result: JSON.stringify(response) });
      return { functionResponse: { name: 'use_computer', response } };
    });
    const result = await sendOpenAIMessageStream(params({ options: undefined, computerActionTurn: true }));
    await expect(collect(result.stream)).resolves.toContain('No llegó el viewport del navegador.');
  });
});
