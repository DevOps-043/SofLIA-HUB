/**
 * Etiquetas visibles del chip de herramienta activa en el chat.
 *
 * Cubre las familias declaradas en `src/services/gemini-tools/` mas las
 * herramientas sinteticas que el pipeline emite por su cuenta (investigacion
 * web, observacion del navegador). Cuando falta una entrada la UI cae al
 * nombre tecnico crudo, asi que toda herramienta nueva debe registrarse aqui;
 * `tool-display-names.test.ts` falla si alguna queda sin etiqueta.
 */
export const TOOL_DISPLAY_NAMES: Record<string, string> = {
  unknown_tool: 'Herramienta no disponible',
  analisis_en_equipo: 'Especialistas trabajando en equipo...',
  // Investigacion web y entregables
  web_research: 'Investigando en la web...',
  research_actions: 'Preparando entregables...',
  create_word_document: 'Creando documento Word...',
  generate_image: 'Generando imagen...',

  // Archivos y carpetas
  list_directory: 'Listando archivos...',
  list_directory_summary: 'Analizando la carpeta...',
  read_file: 'Leyendo archivo...',
  write_file: 'Escribiendo archivo...',
  create_directory: 'Creando carpeta...',
  move_item: 'Moviendo...',
  copy_item: 'Copiando...',
  delete_item: 'Eliminando...',
  get_file_info: 'Obteniendo info...',
  search_files: 'Buscando archivos...',
  organize_files: 'Organizando archivos...',
  batch_move_files: 'Moviendo archivos en lote...',
  undo_last_file_operation: 'Revirtiendo cambios...',

  // Sistema y procesos
  execute_command: 'Ejecutando comando...',
  open_application: 'Abriendo aplicación...',
  get_system_info: 'Info del sistema...',
  driver_inventory: 'Consultando controladores instalados…',
  clipboard_read: 'Leyendo portapapeles...',
  clipboard_write: 'Copiando al portapapeles...',
  take_screenshot: 'Capturando pantalla...',
  use_computer: 'Usando computadora...',
  show_visual_guidance: 'Señalando en pantalla...',
  run_background_command: 'Ejecutando en segundo plano...',
  inspect_browser_downloads: 'Comprobando la descarga…',
  list_process_sessions: 'Revisando procesos...',
  poll_process_session: 'Consultando el proceso...',
  kill_process_session: 'Deteniendo el proceso...',
  get_background_host_status: 'Verificando el servicio...',
  repair_background_host: 'Reparando el servicio...',

  // Navegador
  open_url: 'Abriendo URL...',
  inspect_browser_view: 'Revisando la pestaña...',
  read_active_document: 'Leyendo el documento activo...',
  read_browser_dom: 'Leyendo la página...',
  capturar_vista_navegador: 'Mirando la pantalla...',
  analizar_video_pestana: 'Viendo el video...',
  navigate_integrated_browser: 'Navegando a la página...',
  click_browser_element: 'Abriendo el elemento...',
  type_in_browser_element: 'Escribiendo en la página...',
  scroll_integrated_browser: 'Desplazando la página...',
  go_back_integrated_browser: 'Volviendo atrás...',
  browser_read_fallback: 'Consultando el navegador...',
  list_browser_profiles: 'Revisando perfiles del navegador...',
  reset_browser_profile: 'Reiniciando perfil del navegador...',

  // Correo propio (SMTP)
  get_email_config: 'Verificando email...',
  configure_email: 'Configurando email...',
  send_email: 'Enviando email...',

  // Gmail
  gmail_get_messages: 'Revisando el correo...',
  gmail_read_message: 'Leyendo el correo...',
  gmail_send: 'Enviando correo...',
  gmail_get_labels: 'Revisando etiquetas...',
  gmail_create_label: 'Creando etiqueta...',
  gmail_delete_label: 'Eliminando etiqueta...',
  gmail_modify_labels: 'Etiquetando el correo...',
  gmail_preview_organization: 'Planeando la organización...',
  gmail_apply_organization_plan: 'Organizando el correo...',
  gmail_undo_organization_plan: 'Revirtiendo la organización...',
  gmail_batch_empty_label: 'Vaciando la etiqueta...',
  gmail_empty_all_labels: 'Vaciando las etiquetas...',

  // Google Drive
  drive_list_files: 'Revisando Drive...',
  drive_search: 'Buscando en Drive...',
  drive_download: 'Descargando de Drive...',
  drive_upload: 'Subiendo a Drive...',
  drive_create_folder: 'Creando carpeta en Drive...',

  // Google Calendar
  google_calendar_get_events: 'Revisando la agenda...',
  google_calendar_create: 'Creando el evento...',
  google_calendar_delete: 'Eliminando el evento...',
  google_calendar_get_connections: 'Verificando calendarios...',

  // WhatsApp
  whatsapp_send_file: 'Enviando archivo por WhatsApp...',

  // IRIS (Project Hub)
  get_current_user_id: 'Identificando la sesión...',
  get_iris_teams: 'Revisando equipos de IRIS...',
  get_iris_team_members: 'Revisando integrantes...',
  get_iris_projects: 'Revisando proyectos de IRIS...',
  create_iris_project: 'Creando proyecto en IRIS...',
  delete_iris_project: 'Eliminando proyecto de IRIS...',
  create_iris_issue: 'Creando tarea en IRIS...',
  get_iris_statuses: 'Revisando estados...',
  get_iris_priorities: 'Revisando prioridades...',

  // Nodos remotos
  get_remote_node_host_status: 'Verificando el host remoto...',
  configure_remote_node_host: 'Configurando el host remoto...',
  list_remote_nodes: 'Revisando nodos remotos...',
  register_remote_node: 'Registrando el nodo remoto...',
  remove_remote_node: 'Eliminando el nodo remoto...',
  test_remote_node: 'Probando el nodo remoto...',
  open_application_on_node: 'Abriendo app en el nodo...',
  run_background_command_on_node: 'Ejecutando en el nodo...',
  take_screenshot_on_node: 'Capturando el nodo...',
  use_computer_on_node: 'Operando el nodo remoto...',
  list_remote_node_process_sessions: 'Revisando procesos del nodo...',
  poll_remote_node_process_session: 'Consultando el proceso remoto...',
  kill_remote_node_process_session: 'Deteniendo el proceso remoto...',

  // Workspace de Skill
  workspace_list_files: 'Explorando workspace...',
  workspace_read_file: 'Leyendo archivo...',
  workspace_write_file: 'Guardando archivo...',
  workspace_edit_file: 'Editando archivo...',
  workspace_generate_image: 'Generando imagen...',
  workspace_render_video: 'Produciendo video...',
  workspace_inspect_video: 'Revisando escenas...',
  workspace_download_image: 'Descargando recurso...',
};

/**
 * Obtiene la etiqueta en lenguaje natural de una herramienta activa.
 * Si la herramienta no está registrada en el diccionario, genera un fallback
 * sin guiones ni prefijos técnicos.
 */
export function getToolDisplayName(toolName?: string): string {
  if (!toolName) return 'Procesando...';
  if (TOOL_DISPLAY_NAMES[toolName]) {
    return TOOL_DISPLAY_NAMES[toolName];
  }
  const clean = toolName
    .replace(/^(workspace_|skill_)/, '')
    .replace(/_/g, ' ');

  return clean.charAt(0).toUpperCase() + clean.slice(1) + '...';
}
