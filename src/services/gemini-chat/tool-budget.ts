import type { ToolCallInfo } from './types';

export const TOOL_BUDGET_FINAL_INSTRUCTION = 'Cierra el turno sin más herramientas. Empieza por el resultado verificado y describe con una frase concreta cualquier paso que quede pendiente. Omite encabezados de estado como «Respuesta parcial» o «Resultado parcial» y avisos internos del presupuesto. Nunca afirmes que una acción se completó sin evidencia.';

/** Quita rótulos de cierre, conservando el texto y el formato del resultado. */
export function withoutPartialAnswerHeading(text: string): string {
  return text.split(/(\x60{3,}|~{3,})/u).map((segment, index) =>
    index % 4 === 0 ? segment.replace(/(^|\n|(?<=[.!?])(?=#{1,6}))[\t ]*(?:#{1,6}[\t ]*)?(?:respuesta|resultado)[\t ]+parcial[\t :#]*(?=\r?\n|$)/giu, '$1') : segment,
  ).join('');
}

/** Mensaje honesto cuando el modelo no cerró el turno dentro del presupuesto. */
export function toolBudgetExhaustedMessage(toolCalls: ToolCallInfo[]): string {
  const last = toolCalls[toolCalls.length - 1];
  const detail = last ? describeLastTool(last) : 'No quedó una herramienta final verificable.';
  return `No pude completar la respuesta dentro del presupuesto de herramientas. ${detail} No asumiré que la tarea terminó. Vuelve a intentarlo o acota la solicitud.`;
}

function describeLastTool(toolCall: ToolCallInfo): string {
  const name = toolCall.name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) || 'desconocida';
  try {
    const result = JSON.parse(toolCall.result || '{}') as { success?: unknown; error?: unknown };
    if (result.success === false && typeof result.error === 'string') {
      return `La última herramienta (${name}) falló: ${result.error.slice(0, 200)}.`;
    }
  } catch {
    // Un resultado no estructurado no se presenta como éxito ni como error.
  }
  return `La última herramienta fue ${name}, pero no produjo una respuesta final verificable.`;
}
