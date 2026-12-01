# Auditoría funcional de SofLIA Hub

Pruebas del 1 de diciembre de 2026 en Windows, con Electron 44.9.3. Los resultados de una prueba con datos simulados se identifican como tales.

## Resultados comprobados

| Área | Ejecución | Resultado |
| --- | --- | --- |
| Arranque | `npm run dev` y observación de la ventana real | La pantalla de acceso abrió. La ventana fue visible a los 30,4 s desde el arranque del proceso Electron en desarrollo. |
| Cobertura base | `npm run verify:pr` | 7830 pruebas aprobadas, cinco omitidas. Incluye suites de autenticación, chat, proyectos, ajustes y agentes. |
| Navegador | `npm run browser:smoke:native` con Electron local | 139 comprobaciones aprobadas en 12 fases. Incluye navegación, restauración, descargas, historial, perfil, vista, permisos, passkeys y extensiones de prueba. |
| Portada, fluidez y latencia | `home.cjs`, `fluidity.cjs` y `latency.cjs` con el navegador compilado | Pasaron los temas, los recursos del avatar, el movimiento reducido, la vista a 320 px y el campo de búsqueda con la red externa bloqueada. En condiciones locales de QA se midieron 200 cambios de pestaña, con 1,87 ms de media y cero cambios redundantes de zoom o emulación. Las confirmaciones de apertura, navegación y nueva pestaña tardaron 17,83 ms, 7,62 ms y 8,54 ms. La carga de la página se midió por separado. |
| Selección y descarga en el navegador integrado | `driver-catalog.cjs` en Electron con catálogo local y un archivo de texto de prueba | La opción deshabilitada se rechazó, la válida habilitó la descarga y el clic quedó en la misma pestaña. La descarga en curso ocultó la ruta y, al terminar, se comprobó el contenido del archivo. Se observó una única solicitud, sin activar el modo de escritorio ni abrir otra ventana. |
| Proyectos | `npm run project-hub:smoke:native` | 10 comprobaciones aprobadas en Electron, con servicio remoto y diálogo simulados. |
| Proyectos, recursos y transferencia | 25 suites focalizadas de Vitest | 603 pruebas aprobadas. Cubren creación, recursos, asociación de chats, aislamiento, subida y descarga con datos de prueba. |
| Creación y recursos en la ventana de proyectos | `node test/manual/project-creation/smoke.mjs` y `node test/manual/project-resources/smoke.mjs` | Ambos recorridos pasaron en Electron con datos simulados. Se comprobaron creación y carpeta adicional, Drive y OneDrive, foco y Escape, zoom al 200 %, vista compacta, vista previa de archivos, guardado de páginas y chats. Se generaron ocho capturas por recorrido. |
| Chat flotante y apariencia | `node test/manual/floating-chat/smoke.mjs` | Pasaron en Electron el envío local con Enter, la limpieza del compositor al enviar, la conservación del borrador al minimizar, el arrastre, la selección de modelo y la restauración del tema claro al recargar. Se simularon el controlador y el almacenamiento del tema. |
| Tablero y editor de tareas | `node test/manual/task-board/smoke.mjs` y `node test/manual/task-editor/smoke.mjs` | Pasaron en Electron las vistas tablero y lista, los filtros, el arrastre, la creación, la reapertura de una tarea con la fecha guardada, los recursos, el foco y las vistas compactas. El almacenamiento de tareas fue simulado. |
| Voz | `npm run voice:smoke:native` | 12 comprobaciones de IPC aprobadas con un perfil temporal. |
| Visión local del agente | `npm run validation:smoke:native` | 13 comprobaciones aprobadas en Node y 13 en Electron con modelos ONNX de prueba. |
| Servicios auxiliares Python | `npm run python:smoke:connection` | Los dos servicios conectaron, respondieron al ping, rechazaron una operación desconocida y cerraron limpiamente. Se usó Python 3.12.14 de QA. |
| Selectores y accesibilidad | `npm run select:smoke:native` con Electron local | Seis comprobaciones aprobadas de teclado, árbol de accesibilidad, foco y desplazamiento a zoom del 200 %. |
| Lector local | `npm run python-tools:smoke:native` | 11 comprobaciones de IPC aprobadas con lector simulado y revisión integrada. |
| Exportación | `npm run document-export:smoke:native` | 11 comprobaciones en Node y 11 en Electron con archivos de prueba. |
| Calendario, Gmail y Project Hub | `npm run calendar:smoke:native` | Cifrado, aislamiento de cuenta, restauración y desconexión comprobados con datos ficticios. |
| OAuth de calendario | `npm run calendar:oauth:smoke:native` | Ocho comprobaciones aprobadas con navegador externo simulado. |
| Autenticación, ajustes y agentes | 15 suites focalizadas de Vitest | 198 pruebas aprobadas. Cubren acceso, persistencia de sesión, preferencias, límites de escritorio y WhatsApp con servicios sustituidos. |
| Pantalla de acceso | Observación del Hub de desarrollo, Chromium con la vista compilada y cuatro suites focalizadas | El formulario cabe a 1200 × 800 sin desplazamiento. A 360 × 360 conserva el desplazamiento vertical y permite llegar al botón de Academy sin desbordar en horizontal. 61 pruebas aprobaron con credenciales y servicios simulados, incluidas las etiquetas, el anuncio de errores y el uso de Tab, Espacio y Enter para mostrar u ocultar la contraseña sin enviar el formulario. |
| Navegador y ciclo de vida del agente | Siete suites focalizadas de Vitest | 120 pruebas aprobadas. Cubren enrutamiento, cancelación, reintentos, acciones deterministas y control de ventana con el modelo y los servicios sustituidos. |
| Ajustes de organización | `node test/manual/organization-settings/verify-ui.mjs` | Pasaron ambos temas, el guardado del nombre y el icono en el servicio simulado, la actualización del menú, el acceso denegado a miembros y el ancho de 900 px. |
| Reuniones y Aula | Siete suites focalizadas de Vitest | 58 pruebas aprobadas. Cubren transcripción, autorización audiovisual, eventos en tiempo real y resguardo de las herramientas de reunión. |
| Integración con Codex | `codex-runtime-native.test.ts` con el ejecutable instalado | Contrato de arranque y sesión efímera aprobados sin inferencia ni credenciales. |
| Compilación | `npm run app:smoke:build` | Compilación de app y runtimes aprobada con configuración aislada. |

## Recorridos con la sesión real del Hub

| Recorrido | Resultado observado |
| --- | --- |
| Chat de SofLIA Pro y navegador integrado | Con la sesión activa, el turno abrió la página oficial del HP 240R G9 y devolvió el encabezado, el título de la pestaña y la URL. Se contrastaron con la dirección y el contenido del navegador. La actividad mostró 19 entradas, dos intentos fallidos de navegación y una interacción por verificar, seguidos por una lectura y la respuesta final. No se solicitaron descargas ni instalaciones. |
| Actividad ante un fallo de navegación | En la instancia nueva se solicitó una navegación a un dominio reservado `.invalid`. Chromium devolvió `ERR_NAME_NOT_RESOLVED (-105)`. La actividad mostró el estado Falló y la descripción de la etapa de carga. SofLIA cerró el turno y explicó el error. Pasaron 76 pruebas focalizadas de actividad, navegador y enrutamiento. |
| Edición y persistencia del chat | Se editó y reenvió el mensaje de auditoría. Se comprobó un solo mensaje editado, ninguna copia del original y una respuesta nueva. Tras cambiar de vista y abrir el chat de nuevo, los tres conteos se mantuvieron. |
| Agente de escritorio con Acceso completo | SofLIA abrió Calculadora de Windows, ingresó `2 + 2 =`, devolvió `4` y dejó la aplicación abierta. Se comprobó el `4` directamente en la ventana de Calculadora. No hizo falta aprobar la acción manualmente. El turno seguía activo a los 79 s y se observó cerrado a los 110 s. |
| Reinicio y permisos | Se cerró la ventana, se detuvo la instancia Electron anterior y se inició otro proceso de desarrollo. Volvieron a aparecer los proyectos y ambos chats de auditoría sin volver a introducir credenciales. El menú `+` conservó Acceso completo y marcó los privilegios del sistema como sin verificar. |
| Proyecto existente | Se abrieron Resumen, Tareas, Archivos y Páginas web. Las listas terminaron de cargar. El proyecto mostró la opción de Drive desactivada y explicó cómo conectar una cuenta de Google. La revisión se realizó sin editar el proyecto. |
| Ajustes y conexiones | Ajustes abrió desde el menú de organización. Cargaron Apariencia y voz, WhatsApp y Conexiones API. WhatsApp figuró sin conectar y Google Workspace inactivo. |

## Errores corregidos durante la integración

- Windows devolvió `EPERM` durante la publicación del archivo de políticas del navegador. Se amplió el margen máximo de espera a 1,26 s para bloqueos transitorios. Cada intento vuelve a comprobar el archivo y la autorización. La regresión cubre cinco bloqueos antes de un guardado correcto y siete intentos fallidos conservando el principal.
- La prueba de orden de arranque cargaba servicios ajenos al caso y agotaba el plazo con Node 24. Ahora sustituye esos servicios. La prueba de cancelación de WhatsApp espera la señal de entrada al cargador simulado en lugar de sondear por tiempo. Las cuatro suites de regresión pasaron 54 pruebas.
- Las pruebas visuales de proyectos se detenían en el inspector o en la carga del servidor de desarrollo. Ahora compilan las vistas como archivos locales con sus recursos, conectan al renderer por loopback y usan la captura nativa en una ventana aislada. El caso de guardado de páginas ejerce el botón real y comprueba el proyecto y la URL enviados. Pasaron además 22 pruebas focalizadas de recursos y espacio de trabajo.
- Las pruebas de chat flotante y tareas reutilizan el ejecutor aislado. El editor acepta hasta dos píxeles de diferencia en el ancho medido, como ocurrió con Windows al 125 %, y comprueba el ajuste del diálogo al espacio efectivo. La captura del chat espera el color final del tema para evitar registrar la transición. Pasaron 44 pruebas focalizadas de tablero, chat flotante y ajustes.
- La comprobación de Inicio consultaba la imagen anterior. Ahora valida los recursos y la expresión del avatar vigente. La prueba de organización se detenía al compilar dependencias en el servidor de desarrollo y ahora usa una compilación aislada servida en un puerto local disponible. Ambas correcciones corresponden a las pruebas.
- Las cuatro sondas del navegador compilado aislaban `userData`. El historial del perfil invitado usa `temp`, así que ahora cada ejecución aísla ambos directorios y `sessionData`. Dos ejecuciones simultáneas del catálogo comprobaron que su historial contiene solo su propia visita y que su respaldo cifrado corresponde al archivo SQLite de esa ejecución. Inicio, latencia y fluidez también pasaron sin volver a emitir el aviso de respaldo. Se probó el perfil invitado con datos sintéticos. Las suites del servicio de navegador y de recuperación SQLite aprobaron 309 pruebas.
- En la pantalla de acceso, un elemento decorativo alargaba el área desplazable y el botón para mostrar la contraseña quedaba fuera del recorrido con Tab. Se recortó el fondo decorativo, se añadió foco visible al botón y se expusieron los nombres de los campos y los errores a los lectores de pantalla.
- En el recorrido de HP, la actividad indicó fallos de navegación sin detallar la etapa. Ahora las acciones del navegador pueden mostrar la etapa fallida o sin confirmar mediante un catálogo cerrado. La actividad guarda la clave de la etapa sin copiar argumentos ni errores de la página. El historial anterior no contenía datos suficientes para atribuir los dos reintentos de HP a una causa de red concreta.
- La prueba con `.invalid` produjo el fallo de DNS esperado, pero el navegador mostraba una barra técnica y un área de contenido en blanco. La vista única ahora presenta el motivo en español y deja el código de Chromium como referencia. En Electron se verificó que **Editar dirección** selecciona la URL fallida y que al abrir el catálogo de HP se retira el aviso y se vuelve a mostrar la página. Pasaron 358 pruebas focalizadas del navegador y sus herramientas.
- Tras algunas recompilaciones de desarrollo, el arranque se cortaba al intentar llamar exportaciones ausentes del bundle CommonJS antes de restaurar la sesión. También se reprodujeron dos compiladores escribiendo `main.js` después de recargar la configuración de Vite. El servidor ahora cierra los watchers anteriores antes de iniciar los nuevos y publica la huella de main una vez escrita su salida. Main de desarrollo se emite en un solo archivo. Se verificaron cuatro reinicios automáticos entre cambios de configuración y fuente y sus restauraciones. Cada uno registró un PID nuevo, una sola escritura de main, sesión SOFIA aplicada y la lista real de proyectos cargada. Pasaron 83 pruebas de arranque y autenticación y cuatro del coordinador de reinicios.
- Una recompilación de preload recargó la sesión en el mismo PID. La espera automática del listado agotó 60 s en la primera pasada. Tras retirar la sonda, se comprobó el listado real en ese mismo PID con el botón Actualizar proyectos. También se abrió la pestaña Inicio del navegador tras recargar la configuración. El build de producción aislado terminó con sus fragmentos y sin archivos `.env`.

Para repetir las sondas del navegador compilado, ejecuta `npm run app:smoke:build` y usa Electron con el archivo de prueba bajo `test/manual/browser-native/`, el directorio del build aislado y una ruta JSON absoluta nueva para la evidencia.

## Comprobaciones pendientes con cuenta o recursos reales

| Recorrido pendiente | Recurso necesario |
| --- | --- |
| Envío de credenciales desde una sesión cerrada | La sesión ya estaba activa cuando comenzó la revisión. Se comprobó su restauración tras reiniciar, queda pendiente enviar el formulario desde una sesión cerrada. |
| Proyectos y recursos con un proveedor real | Un proyecto de prueba y una cuenta de Drive o OneDrive habilitada para ese proyecto. |
| Acciones de integraciones externas | Datos de prueba y permisos propios de cada integración. Incluye correo, WhatsApp, calendario y reuniones con participantes externos. |
| Voz y Aula con dispositivos | Una sesión de prueba con el micrófono y la cámara seleccionados. |
| Comparación, descarga de un controlador real de HP y verificación posterior a la instalación | Un paquete compatible confirmado y autorización para instalarlo en un entorno de prueba. El acceso al catálogo público ya se comprobó con Terra. |

- Cuatro pruebas específicas de Linux quedaron omitidas en la suite de Windows. La integración nativa de Codex, quinta omisión de la compuerta, se ejecutó por separado con éxito.
