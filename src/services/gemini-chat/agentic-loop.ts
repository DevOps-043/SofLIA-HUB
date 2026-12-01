import { LONG_RUNNING_TOOL_TIMEOUTS_MS } from './tool-timeouts';
import { sanitizeAssistantText } from './assistant-text-sanitizer';
import { completedStreamResult, isAbortError, singleChunkStream, stoppedStreamResult } from './streams';
import { isMalformedFunctionCall, resolveEmptyGeminiText } from './empty-response';
import { getPublicAiErrorMessage } from './public-error';
import { resolveMediaResolution, withAbortSignal, type GeminiChatConfig } from './model-config';
import { buildMultimodalContent } from './message-content';
import { withGeminiModelCall, withToolTimeout } from './resilience';
import { executeGeminiToolCall, isKnownGeminiTool } from './tool-dispatch';
import {
  inspectWorkspaceCompletion,
  workspaceIncompleteMessage,
  WORKSPACE_REPAIR_INSTRUCTION,
} from './workspace-completion';
import type { SendMessageStreamOptions, StreamResult, ToolCallInfo } from './types';
import { TOOL_BUDGET_FINAL_INSTRUCTION, toolBudgetExhaustedMessage, withoutPartialAnswerHeading } from './tool-budget';

/**
 * Recuperacion ante una llamada de herramienta mal formada, con la misma
 * escalada que ya usaba el agente de WhatsApp (`electron/wa-agent/agent-loop.ts`):
 * primero se pide reemitir la llamada y, si vuelve a fallar, se pide responder
 * SIN herramientas. Insistir una tercera vez no aporta; bajar a texto si deja
 * al usuario con una respuesta util en vez de un callejon sin salida.
 *
 * Ninguna repite la peticion del usuario: la sesion ya la tiene en su
 * historial, y duplicarla haria que el modelo la tratara como otra solicitud.
 */
const MALFORMED_CALL_INSTRUCTIONS = [
  'Tu ultima llamada a una herramienta llego mal formada y no se pudo ejecutar. Vuelve a emitirla ahora con el nombre exacto de la herramienta y sus argumentos en JSON valido, sin texto adicional.',
  'Tu llamada volvio a llegar mal formada. NO uses herramientas en esta respuesta: contesta al usuario con texto, di que no pudiste completar la accion y pide que reformule la solicitud.',
] as const;

export async function runAgenticLoop(params: {
  chatSession: any;
  /** Config de la sesion; se reenvia en cada peticion (no se hereda). */
  chatConfig: GeminiChatConfig;
  messageContent: any;
  options?: SendMessageStreamOptions;
  allToolCalls: ToolCallInfo[];
  allGeneratedImages: string[];
  failFastOnModelError?: boolean;
  driverReview?: boolean;
}): Promise<StreamResult> {
  const signal = params.options?.signal;
  // `abortSignal` viaja DENTRO del config, y el config por peticion no hereda
  // del de la sesion: mandarlo solo con la señal dejaria al turno sin tools ni
  // systemInstruction a media conversacion.
  const requestConfig = withAbortSignal(params.chatConfig, signal);
  async function evaluate<T>(operation: () => Promise<T>, finalizing = false): Promise<T> {
    const event = { id: crypto.randomUUID(), kind: 'phase', name: finalizing ? 'close' : 'evaluate' } as const;
    params.options?.onActivity?.({ ...event, status: 'running' });
    try {
      const result = await operation();
      params.options?.onActivity?.({ ...event, status: 'completed' });
      return result;
    } catch (error) {
      params.options?.onActivity?.({ ...event, status: signal?.aborted ? 'interrupted' : 'failed' });
      throw error;
    }
  }

  if (signal?.aborted) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);

  let response: any;
  try {
    response = await evaluate(() => withGeminiModelCall(
      'Gemini initial agentic message',
      () => params.chatSession.sendMessage({ message: params.messageContent, config: requestConfig }),
      { signal },
    ));
  } catch (error: any) {
    if (isAbortError(error, signal)) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);
    if (params.failFastOnModelError) throw error;
    return safeFailureResult(error, params);
  }
  // Una Skill con espacio de trabajo entrega varios archivos, no una respuesta:
  // con el tope de 10 el turno se quedaba a medias sobre una carpeta a medio
  // escribir y respondia como si hubiera terminado.
  let maxIterations = params.driverReview ? 36 : params.options?.activeSkill?.workspaceId ? 20 : 10;
  let malformedRetries = 0;

  while (maxIterations >= 0) {
    const finalizing = maxIterations === 0;
    maxIterations -= 1;
    if (signal?.aborted) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);
    // `@google/genai` devuelve la respuesta directa, sin envoltorio `{ response }`.
    const parts = response.candidates?.[0]?.content?.parts || [];
    collectInlineImages(parts, params.allGeneratedImages);
    const functionCalls = parts.filter((part: any) => part.functionCall);
    if (functionCalls.length === 0) {
      // El turno acabo sin llamada utilizable porque el modelo la genero mal.
      // Antes esto terminaba el turno y obligaba al usuario a reescribir su
      // peticion; es un fallo transitorio y se reintenta solo.
      if (!finalizing && malformedRetries < MALFORMED_CALL_INSTRUCTIONS.length && isMalformedFunctionCall(response)) {
        const instruccion = MALFORMED_CALL_INSTRUCTIONS[malformedRetries];
        malformedRetries += 1;
        try {
          response = await withGeminiModelCall(
            'Gemini malformed function call retry',
            () => params.chatSession.sendMessage({
              message: [{ text: instruccion }],
              config: requestConfig,
            }),
            { signal },
          );
          continue;
        } catch (error) {
          if (isAbortError(error, signal)) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);
          if (params.failFastOnModelError) throw error;
          return safeFailureResult(error, params);
        }
      }
      const completion = await inspectWorkspaceCompletion(params.options?.activeSkill);
      if (completion.required && !completion.ready) {
        if (finalizing) break;
        try {
          response = await withGeminiModelCall(
            'Gemini incomplete workspace repair',
            () => params.chatSession.sendMessage({
              message: [{ text: `${WORKSPACE_REPAIR_INSTRUCTION}\n\nComprobacion: ${completion.message}` }],
              config: requestConfig,
            }),
            { signal },
          );
          continue;
        } catch (error: any) {
          if (isAbortError(error, signal)) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);
          if (params.failFastOnModelError) throw error;
          return safeFailureResult(error, params);
        }
      }
      return finalTextResult(parts, response, params);
    }

    if (finalizing) break;

    const resolutionOrder = ['low', 'medium', 'high'];
    let batchResolution: string | undefined;
    const functionResponses = await executeFunctionCalls(functionCalls, params, resolution => {
      if (!resolution || !resolutionOrder.includes(resolution)) return;
      if (!batchResolution || resolutionOrder.indexOf(resolution) < resolutionOrder.indexOf(batchResolution)) {
        batchResolution = resolution;
        requestConfig.mediaResolution = resolveMediaResolution(resolution);
      }
    });
    if (signal?.aborted) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);
    if (functionResponses.length === 0) return finalTextResult(parts, response, params);
    try {
      response = await evaluate(() => withGeminiModelCall(
        'Gemini tool response message',
        // El SDK las empaqueta como `role: "user"`, que es lo que Gemini 3
        // acepta; el SDK legado usaba `role: "function"` y devolvia 400.
        () => params.chatSession.sendMessage({
          message: maxIterations === 0 ? [...functionResponses, { text: TOOL_BUDGET_FINAL_INSTRUCTION }] : functionResponses,
          config: maxIterations === 0 ? { ...requestConfig, tools: [], toolConfig: undefined } : requestConfig,
        }),
        { signal },
      ), maxIterations === 0);
    } catch (error: any) {
      if (isAbortError(error, signal)) return stoppedStreamResult(params.allToolCalls, params.allGeneratedImages);
      if (params.failFastOnModelError) throw error;
      return safeFailureResult(error, params);
    }
  }

  const completion = await inspectWorkspaceCompletion(params.options?.activeSkill);
  const fallbackText = completion.required && !completion.ready
    ? workspaceIncompleteMessage(params.options?.activeSkill)
    : toolBudgetExhaustedMessage(params.allToolCalls);
  return {
    stream: singleChunkStream(fallbackText),
    sources: Promise.resolve(null),
    toolCalls: params.allToolCalls,
    generatedImages: params.allGeneratedImages.length > 0 ? params.allGeneratedImages : undefined,
  };
}



async function executeFunctionCalls(
  functionCalls: any[],
  params: {
    options?: SendMessageStreamOptions;
    allToolCalls: ToolCallInfo[];
    allGeneratedImages: string[];
  },
  onMediaResolution: (resolution: string | undefined) => void,
): Promise<any[]> {
  const responses: any[] = [];
  for (const part of functionCalls) {
    if (params.options?.signal?.aborted) break;
    const fc = (part as any).functionCall;
    // El catalogo del turno incluye las herramientas de la Skill activa; sin
    // Skill, la comprobacion es la del catalogo base de siempre.
    if (!isKnownGeminiTool(fc.name, params.options?.activeSkill)) continue;
    try {
      const ejecutada = await withToolTimeout(
        `Tool call ${fc.name}`,
        signal => executeGeminiToolCall(fc.name, fc.args || {}, { ...params.options, signal }, params.allToolCalls, params.allGeneratedImages),
        LONG_RUNNING_TOOL_TIMEOUTS_MS[fc.name],
        params.options?.signal,
      );
      responses.push({ functionResponse: ejecutada.functionResponse });
      // La captura viaja como IMAGEN, no dentro del JSON: en base64 dentro del
      // texto costaba cientos de miles de tokens y tumbaba el turno.
      for (const dataUrl of ejecutada.images ?? []) {
        const inline = toInlineData(dataUrl);
        if (inline) responses.push(inline);
      }
      // Un video no cabe como imagen: viaja como parte propia, con su ventana
      // temporal, por el mismo constructor que usa el mensaje del usuario.
      if (ejecutada.media?.length) {
        const construido = buildMultimodalContent('', ejecutada.media);
        onMediaResolution(construido.envelope.resolution);
        if (Array.isArray(construido.content)) responses.push(...construido.content.slice(1));
        params.options?.onMediaEnvelope?.(construido.envelope);
      }
    } catch (error: any) {
      // Si use_computer expiro, abortar la tarea en el main para no dejar un
      // agente zombi ejecutando acciones a espaldas del usuario.
      if (fc.name === 'use_computer' && error?.name === 'TimeoutError') {
        try { await (window as any).desktopAgent?.abort?.(); } catch { /* mejor esfuerzo */ }
      }
      const errorResult = { success: false, error: error.message || 'Timeout ejecutando herramienta.' };
      params.allToolCalls.push({ name: fc.name, args: fc.args || {}, result: JSON.stringify(errorResult) });
      responses.push({ functionResponse: { name: fc.name, response: errorResult } });
    }
  }
  return responses;
}

/** Convierte una data URL en la parte `inlineData` que espera el SDK. */
function toInlineData(dataUrl: string): { inlineData: { mimeType: string; data: string } } | null {
  const separador = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || separador === -1) return null;
  const mimeType = dataUrl.slice(5, dataUrl.indexOf(';'));
  const data = dataUrl.slice(separador + 1);
  return mimeType && data ? { inlineData: { mimeType, data } } : null;
}

/**
 * Graficas de code execution (matplotlib) llegan como partes inlineData en
 * cualquier iteracion del loop; se acumulan para mostrarlas en el mensaje.
 */
function collectInlineImages(parts: any[], allGeneratedImages: string[]) {
  for (const part of parts) {
    const data = part?.inlineData || part?.inline_data;
    const mimeType = String(data?.mimeType || data?.mime_type || '');
    if (!data?.data || !mimeType.startsWith('image/')) continue;
    const dataUrl = `data:${mimeType};base64,${data.data}`;
    if (!allGeneratedImages.includes(dataUrl)) allGeneratedImages.push(dataUrl);
  }
}

function finalTextResult(
  parts: any[],
  response: any,
  params: { allToolCalls: ToolCallInfo[]; allGeneratedImages: string[]; driverReview?: boolean },
): StreamResult {
  const fullText = sanitizeAssistantText(
    parts.filter((part: any) => part.text && part.thought !== true).map((part: any) => part.text).join(''),
  );
  return completedStreamResult(
    resolveEmptyGeminiText(params.driverReview ? withoutPartialAnswerHeading(fullText).trim() : fullText, response, params.allGeneratedImages),
    response,
    params.allToolCalls,
    params.allGeneratedImages,
  );
}

function safeFailureResult(
  error: unknown,
  params: { allToolCalls: ToolCallInfo[]; allGeneratedImages: string[] },
): StreamResult {
  const message = getPublicAiErrorMessage(error);
  console.warn('[GeminiChat] Falló el ciclo de herramientas:', message);
  return {
    stream: singleChunkStream(message),
    sources: Promise.resolve(null),
    toolCalls: params.allToolCalls.length > 0 ? params.allToolCalls : undefined,
    generatedImages: params.allGeneratedImages.length > 0 ? params.allGeneratedImages : undefined,
  };
}
