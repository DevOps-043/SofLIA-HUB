import { booleanProp, emptyParams, numberProp, objectParams, stringProp } from './schema';
import type { GeminiFunctionDeclaration } from './types';

export const COMPUTER_AUTOMATION_TOOL_DECLARATIONS: GeminiFunctionDeclaration[] = [
  {
    name: 'show_visual_guidance',
    description: 'Señala un control por su texto visible en el escritorio y acerca el orbe de SofLIA para explicar o dar una pista. No hace clic ni escribe. Úsala cuando el usuario pide resaltar, señalar o mostrar dónde actuar. Si el control no está visible, informa que debe mostrarse; no inventes coordenadas ni declares realizada la acción.',
    parameters: objectParams({ target_text: stringProp('Texto visible del control que se debe señalar.'), instruction: stringProp('Explicación breve para el usuario, máximo 300 caracteres.'), style: stringProp('Estilo opcional: frame, halo, arrow o focus.') }, ['target_text', 'instruction']),
  },
  {
    name: 'use_computer',
    description: 'Ejecuta una tarea visual en una aplicación externa que el usuario haya pedido. Usa backend desktop para escritorio o uia para controles nativos. Dentro del navegador integrado usa las herramientas de la pestaña, incluso si hay diálogos o contenido dinámico. El backend browser con perfil o modo aislado explícito abre una sesión separada sólo a petición del usuario. Aplica el permiso vigente y verifica el efecto. El resultado incluye outcome.estado; sólo afirma éxito con completada. Ante bloqueo, cancelación o presupuesto agotado, conserva el progreso confirmado y explica el paso pendiente.',
    parameters: objectParams({
      task: stringProp('Descripcion detallada de la tarea.'),
      max_steps: numberProp('Maximo de pasos.'),
      backend: stringProp('Opcional: auto, browser, uia o desktop.'),
      start_url: stringProp('URL inicial para una tarea web. Opcional.'),
      browser_profile: stringProp('Perfil persistente opcional para browser_web.'),
      browser_isolated: booleanProp('Si es true, fuerza una sesion web aislada.'),
      reset_browser_profile: booleanProp('Si es true, limpia el perfil web indicado antes de ejecutar.'),
    }, ['task']),
  },
  { name: 'list_browser_profiles', description: 'Lista los perfiles persistentes disponibles para browser_web.', parameters: emptyParams() },
  { name: 'reset_browser_profile', description: 'Borra un perfil persistente de browser_web.', parameters: objectParams({ profile_id: stringProp('ID del perfil a limpiar.') }, ['profile_id']) },
];
