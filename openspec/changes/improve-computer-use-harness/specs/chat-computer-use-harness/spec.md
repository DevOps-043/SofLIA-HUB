## ADDED Requirements

### Requirement: Interacción dentro del navegador integrado
El chat SHALL resolver las acciones de la pestaña mediante el controlador del navegador. La consola de actividad SHALL reflejar los pasos del turno. El agente visual externo SHALL quedar disponible para acciones explícitas fuera de la pestaña.

#### Scenario: Estado de carga de una página externa
- **WHEN** la pestaña activa empieza y termina de cargar un documento externo
- **THEN** el navegador anuncia la carga durante la transición y retira el anuncio al terminar

#### Scenario: Trabajo solicitado en segundo plano sin referencia a la pestaña
- **WHEN** el usuario pide una tarea apta para el equipo ejecutor en segundo plano
- **THEN** el enrutador conserva la ejecución en segundo plano. Una marca de tiempo de video sigue admitiendo observación de la pestaña

#### Scenario: Selector y diálogo en el catálogo de un fabricante
- **WHEN** un catálogo solicita una versión del sistema o muestra un diálogo sobre el contenido
- **THEN** el agente puede identificar sus controles y seleccionar la opción observada en la pestaña respetando las guardas del sitio. La interacción ordinaria no activa el orbe externo

#### Scenario: Evidencia insuficiente sobre un paquete
- **WHEN** no se puede probar la compatibilidad o la instalación de un controlador
- **THEN** SofLIA conserva las comparaciones y las transferencias verificadas, identifica la comprobación pendiente y evita declarar una instalación completada

#### Scenario: Instalación expresamente solicitada
- **WHEN** el usuario pide revisar e instalar controladores actualizables
- **THEN** SofLIA resuelve el catálogo y la descarga en la pestaña. Continúa en el escritorio sólo con un paquete compatible, una transferencia comprobada y la aprobación humana de la operación. Consulta el inventario actual para verificar el cambio de versión

### Requirement: Revisión de controladores con evidencia local
El harness SHALL reconocer las solicitudes de descarga con pronombres y preparar un inventario de Windows de sólo lectura cuando el usuario pida revisar controladores instalados. SHALL permitir cotejar el modelo, los identificadores y las versiones con fuentes oficiales y verificar cada descarga por su registro.

#### Scenario: Revisar y descargar actualizaciones de controladores
- **WHEN** el usuario pide revisar controladores actualizables y descargarlos
- **THEN** el turno obtiene primero el inventario estructurado, conserva el modelo seleccionado y usa las herramientas web y del navegador para verificar compatibilidad y transferencia. Mantiene separados los dispositivos sin evidencia suficiente y los paquetes confirmados

### Requirement: Actividad visible del turno
El chat SHALL mostrar una actividad desplegable con las evaluaciones, las acciones emitidas y sus estados. La respuesta final SHALL quedar separada de los mensajes de avance del modelo.

#### Scenario: Cierre de un turno con trabajo pendiente
- **WHEN** el turno recibe texto de progreso y luego produce su respuesta final o agota las rondas
- **THEN** el chat muestra los pasos y el estado en la actividad y presenta el resultado en prosa, sin rótulos técnicos de respuesta parcial. El historial de actividad almacena etiquetas y estados, sin argumentos, cargas de herramientas ni razonamiento privado

#### Scenario: Una acción del navegador falla o queda por verificar
- **WHEN** el controlador integrado identifica una etapa fallida o sin confirmar
- **THEN** la actividad muestra su descripción de un catálogo cerrado. El historial guarda únicamente la clave de ese detalle y descarta los datos de la página y el error original

#### Scenario: El control observado no admite el clic en la página actual
- **WHEN** main identifica que la referencia venció, el elemento quedó oculto o cubierto, la opción ya no está disponible o el control está deshabilitado
- **THEN** el IPC devuelve una clave de diagnóstico fija y la actividad presenta la causa correspondiente sin guardar etiquetas del sitio, referencias DOM ni texto arbitrario del error

#### Scenario: El centro del control observado está cubierto
- **WHEN** el centro visible del control coincide con otro elemento
- **THEN** el navegador puede usar otro punto dentro del mismo control tras verificarlo en su documento y sus marcos padres. Si no encuentra un punto válido, rechaza el clic sin emitir eventos de entrada

#### Scenario: La identidad de Lia llega después de la sesión SOFIA
- **WHEN** cambia la identidad de Lia después de que el panel de Archivos haya solicitado los trabajos
- **THEN** main invalida el contexto y las vistas previas anteriores, y el panel vuelve a consultar los trabajos del ámbito autorizado

### Requirement: Permisos locales en el compositor
El chat SHALL ofrecer **Aprobar por mí** y **Acceso completo** desde el menú `+`. Aprobar por mí SHALL evaluar las acciones de bajo riesgo en main y pedir revisión para el resto. Acceso completo SHALL requerir autorización explícita al activarlo y reutilizar ese permiso en las operaciones locales de Computer Use, Desktop Agent y el navegador integrado sin pedir revisión por acción.

#### Scenario: Consultar los privilegios de la aplicación
- **WHEN** el usuario abre el menú de permisos en Windows, macOS o Linux
- **THEN** ve el modo de SofLIA y el nivel efectivo del proceso cuando puede verificarse. La comprobación es de sólo lectura y la elevación se mantiene bajo el control del sistema operativo

#### Scenario: Iniciar una tarea de escritorio
- **WHEN** el chat inicia una tarea de Desktop Agent con Acceso completo vigente
- **THEN** main valida la tarea y la ejecuta con la autorización de la ventana

#### Scenario: Política de navegador
- **WHEN** el navegador solicita acceso del agente a un sitio y el modo Acceso completo está vigente
- **THEN** se autoriza para esa sesión y se respetan los bloqueos configurados, los documentos sensibles y las políticas de la organización

#### Scenario: Revocar la autorización
- **WHEN** el usuario vuelve a Aprobar por mí
- **THEN** main retira la autorización activa y elimina la autorización guardada para esa cuenta en el equipo

#### Scenario: Reiniciar la aplicación
- **WHEN** el usuario vuelve a abrir SofLIA y se autentica con la cuenta que autorizó Acceso completo en ese equipo
- **THEN** main restaura la elección guardada. Cada tarea sigue vinculada a su ventana y sesión autenticada, y otra cuenta conserva su propia elección

#### Scenario: Copia iniciada por el usuario
- **WHEN** la persona copia texto desde el chat
- **THEN** la interfaz usa el portapapeles del documento sin solicitar revisión de Computer Use

#### Scenario: Operación local ordinaria del agente
- **WHEN** Acceso completo está vigente y el agente copia texto o mueve un archivo local sin sobrescribir
- **THEN** main ejecuta la operación validada sin pedir una segunda aprobación

### Requirement: Identidad de mensajes editados
Guardar una edición SHALL actualizar el mensaje con su identidad original y descartar la rama posterior conocida que se regenera. El caché y la sincronización SHALL conservar la revisión y ocultar los mensajes de la rama reemplazada sin borrar registros ajenos al turno.

#### Scenario: Recarga con mensajes anteriores
- **WHEN** la sincronización devuelve una versión vieja del mensaje editado o mensajes de su rama anterior
- **THEN** la interfaz muestra una sola copia con el texto editado y conserva otros mensajes que no pertenecían al reemplazo

#### Scenario: Reintentar un mensaje sin respuesta
- **WHEN** el usuario selecciona Enviar desde el editor del último mensaje, que quedó sin respuesta y sin un turno activo
- **THEN** el chat ejecuta un nuevo intento con el mismo mensaje aunque su texto no haya cambiado

### Requirement: Navegación y descargas verificables
El harness SHALL abrir y navegar en la pestaña integrada aunque el panel todavía esté cerrado. SHALL comprobar el estado de una descarga con el registro del navegador antes de tratarla como completa.

#### Scenario: Vence la confirmación de una interacción
- **WHEN** expira o se cancela la espera de confirmación para un clic o envío en el navegador
- **THEN** la interfaz retira la revisión y una decisión tardía no ejecuta la interacción
- **AND** el vencimiento se comunica como falta de autorización antes de realizar la acción

#### Scenario: Leer después de usar la rueda del navegador
- **WHEN** el agente desplaza la pestaña visible con la rueda
- **THEN** main da al documento una espera acotada para actualizar la vista antes de confirmar la acción y rechaza la observación si cambió el contexto

#### Scenario: Localizar texto para comprobar una versión
- **WHEN** el agente necesita un dato puntual en el documento autorizado de la pestaña activa
- **THEN** puede buscar una frase literal sin desplazar la página y recibe fragmentos acotados, la identidad del documento y el indicador de extracción truncada. Una búsqueda vacía indica falta de evidencia y no confirma compatibilidad

#### Scenario: Detener una navegación del agente
- **WHEN** la persona detiene el turno mientras carga una página en el navegador integrado
- **THEN** el navegador detiene la carga, conserva el último documento y omite los errores de Chromium asociados a esa cancelación. Las cargas posteriores conservan su propia señalización de errores

#### Scenario: Fallo de red en una pestaña integrada
- **WHEN** la carga principal de una pestaña integrada termina con un error de red reconocido
- **THEN** la interfaz explica el error en español, muestra un código de diagnóstico acotado y ofrece acciones de recuperación iniciadas por el usuario. La vista única sustituye la superficie vacía por la explicación. Los bloqueos de seguridad conservan su intersticial y los errores de marcos secundarios no sustituyen la página

#### Scenario: DOM disponible sin captura visual
- **WHEN** la pestaña visible carga y la captura visual está vacía o no se puede obtener
- **THEN** el controlador determinista puede leer el DOM autorizado y seguir por referencias. Si la lectura falla, el chat recibe la etapa y el motivo, y conserva el resultado de la navegación

#### Scenario: Enlace de descarga fuera de la vista
- **WHEN** el agente pide revelar un enlace por su etiqueta o ruta en la página activa
- **THEN** se busca con límites dentro de la página y, si coincide un enlace renderizado, se desplaza hasta él y se devuelve una referencia DOM actual. El desplazamiento aplica la política de interacción del sitio. Una referencia anterior nunca debe identificar otro nodo por ocupar su posición en la lista

#### Scenario: Lectura interrumpida por el destino de un enlace
- **WHEN** el clic abre el destino observado y la lectura pierde vigencia durante la transición o en la primera observación después de cargar
- **THEN** el harness espera de forma acotada a que se confirme el destino en la pestaña de origen o en una nueva pestaña que main asoció a esa apertura después del clic
- **AND** pide una lectura con las autorizaciones vigentes, devuelve el documento esperado y ejecuta el clic una vez

#### Scenario: Abrir la primera página de una tarea
- **WHEN** el chat navega a un destino autorizado con el panel cerrado
- **THEN** abre el panel, conserva el destino y devuelve una observación de la pestaña o un fallo explícito

#### Scenario: Reenviar un mensaje editado que abre el navegador
- **WHEN** el turno vigente abre el navegador integrado y el chat pasa al panel lateral
- **THEN** el mismo turno sigue en curso y publica el resultado o el error en la misma conversación

#### Scenario: Transferencia en curso o interrumpida
- **WHEN** el navegador aún está descargando un archivo o lo marca como interrumpido
- **THEN** el resultado conserva el estado real y sólo incluye el destino final tras completarse

#### Scenario: El enlace oficial de descarga abre otra pestaña
- **WHEN** un clic del navegador abre una URL HTTP(S) en una nueva pestaña integrada
- **THEN** la navegación conserva la referencia de origen y la política de privacidad entregadas por Chromium. Se siguen aplicando las reglas de navegación y descarga

#### Scenario: Clic sin transferencia confirmada
- **WHEN** el agente solicita esperar el comienzo de una descarga tras un clic
- **THEN** el clic se ejecuta una vez. El agente recibe las transferencias nuevas observadas o un estado explícito de espera agotada y puede examinar la página de resultado antes de decidir cómo continuar

#### Scenario: Cierre de la indicación de un control DOM
- **WHEN** el clic o la escritura terminan o detectan un control inválido
- **THEN** se retira su indicación visual sin cerrar una indicación posterior de otra tarea

#### Scenario: Página con más controles que el presupuesto de contexto
- **WHEN** la observación del navegador excede el tamaño de una respuesta de herramienta
- **THEN** el modelo conserva un DOM acotado con referencias utilizables y recibe el enlace revelado explícitamente aunque esté al final de la página

#### Scenario: Un clic abre una página que tarda en cargar
- **WHEN** el clic termina y el navegador sigue cargando el documento activo
- **THEN** la herramienta espera de forma acotada y devuelve el DOM del destino o indica que sigue cargando. El clic sólo se envía una vez

#### Scenario: Tarea de computadora con recuperación y pasos pendientes
- **WHEN** el chat OpenAI necesita más de diez rondas para recuperar la navegación y verificar el resultado
- **THEN** dispone de un presupuesto de 24 rondas con acciones secuenciales. Si el modelo intenta cerrar tras un fallo recuperable, el arnés ofrece una continuación acotada que conserva el contexto y respeta las decisiones de usuario y sitio
