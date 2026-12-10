# Verificación del módulo Proyectos

## Alcance observado

La aplicación instalada abrió con la sesión guardada. En un proyecto de QA de la organización activa se revisaron el listado, Resumen, Tareas, Archivos, Páginas web, Chats, Hitos, Ciclos, Equipos, Métricas y Actividad. El proyecto no tenía equipo asignado. Tareas informó ese requisito. Archivos mostraba «Añadir archivo» deshabilitado sin una acción de recuperación. También se abrió el formulario de alta y se canceló el selector real de Windows. El formulario quedó disponible y se cerró sin guardar. El estado de cuenta mostró Drive y OneDrive sin sesión vinculada. Las operaciones de escritura se ejecutaron en perfiles y bases de prueba.

| Flujo | Evidencia |
|---|---|
| Listado, organización y proyectos heredados | Pruebas del sidebar y carpeta Lia. Se verificaron apertura, cursor, reintento, filas duplicadas y exclusión de otro espacio. El selector de destino del navegador también verifica su espacio. |
| Creación, edición y ubicación | Electron con doble de datos para selector local, carpeta adicional, Drive, OneDrive y cancelación. El editor conserva el borrador en un conflicto. La base ejercitó la revisión antes y después del cambio. |
| Carpeta local y archivos | Electron con perfil temporal, IPC real, manifiesto y archivo ficticio. Se rechazó una ventana ajena. Pruebas dirigidas cubrieron manifiesto ajeno, rol lector, ruta inyectada, traslado y cambio de organización durante el diálogo. |
| Recursos y páginas | Electron con vista previa, selector Drive, guardado de página, navegación, chats y ancho compacto. Contratos de subida, descarga, cancelación y almacenamiento se probaron con dobles. |
| Tareas, hitos y equipos | Tablero/Lista, filtros, siete fases y movimiento en Electron. Vitest y base efímera cubrieron tareas, subtareas, comentarios, documentos, archivo lógico, asignación, equipo, miembro, roles y revisión. |
| Métricas y actividad | Cálculo de avance y vencimiento, canceladas, lectura paginada y rechazo de totales que exceden el presupuesto. El entorno instalado mostró el estado vacío de Actividad. |
| Aislamiento | Se probaron dos actores y dos espacios ficticios en la base efímera. Las autorizaciones del proveedor y el acceso cruzado real requieren cuentas de prueba específicas. |

## Comprobaciones ejecutadas

- Suite dirigida de Proyectos, carpetas y Workspace. 800 pruebas aprobadas en 40 archivos.
- Electron IPC. 11 comprobaciones aprobadas con perfil temporal y red bloqueada.
- Electron UI. Pasaron los escenarios de creación, panel de gestión, tablero/lista, recursos y chat flotante. Se corrigieron selectores antiguos del smoke de gestión para seguir el flujo actual.
- PostgreSQL efímero. 52 comprobaciones aprobadas para migración, reejecución, rollback, permisos, integridad y revisiones.
- Typecheck, lint incremental, arnés, documentación y OpenSpec estricto aprobados.
- `npm run verify:pr` completó las etapas de calidad, los contratos Python y la suite global en la revisión que incluye el arreglo del detalle de páginas guardadas. Pasaron 7.895 pruebas y se omitieron 5. El verificador aprobó la cobertura en 2.784 fuentes con 64,95 % de líneas, 62,91 % de sentencias, 59,63 % de funciones y 56,49 % de ramas.

## Compilación corregida con servicios reales

Se compiló el renderer, el proceso principal y el preload del worktree de auditoría. Electron arrancó con un perfil de QA separado, autenticó la cuenta en SOFIA y cargó el documento `dist/index.html` del worktree. El listado mostró el proyecto de QA de la organización activa. Al reiniciar el proceso de Electron con ese perfil, el listado volvió a cargar sin introducir credenciales.

| Flujo | Resultado observado |
|---|---|
| Edición | El proyecto cargó su nombre, estado y prioridad en el editor nuevo. Escribir en la descripción habilitó Guardar cambios. Cerrar y reabrir descartó el borrador y volvió a deshabilitar el botón. |
| Recuperación local | Archivos mostró Vincular carpeta existente. El diálogo de Windows se abrió y Cancelar devolvió el control al panel. Se seleccionó después una carpeta de QA vacía. La aplicación rechazó la carpeta porque su manifiesto no correspondía al proyecto y mantuvo Añadir archivo deshabilitado. |
| Métricas | La vista cargó el resumen de tareas y mostró que las canceladas quedan fuera del cálculo del avance. |
| Secciones y estados vacíos | Tareas mostró Tablero, Lista y el requisito de un equipo principal. Hitos cargó el hito de QA. Ciclos y Actividad informaron ausencia de registros. Equipos mostró Colaboradores del proyecto. |
| Páginas web y navegador | En la compilación reconstruida, el detalle mostró la dirección del marcador existente y la acción Abrir página. La acción cerró el diálogo y cargó el destino en el navegador integrado del proyecto. |
| Chats y alta | Chats del proyecto mostró las conversaciones vinculadas. Desde el listado general se abrió Nuevo proyecto, se canceló el selector local de Windows y se cerró el formulario. Google Drive y OneDrive pidieron iniciar sesión en el perfil de QA. |

El detalle de una página guardada de QA omitía la dirección y la acción de apertura cuando el dato venía de la referencia externa. Se reprodujo en la ventana autenticada y con una prueba de regresión que falló antes del arreglo. Después de la corrección pasaron 39 pruebas dirigidas de recursos, panel y listado, además de typecheck y OpenSpec estricto.

### Guardado y recuperación con datos de QA

Con autorización expresa se creó **QA SofLIA - Guardado y reapertura 09 dic** en Empresa Demo desde la compilación del worktree. El proyecto quedó disponible para revisión y sus archivos residen en una carpeta temporal dedicada de Windows.

| Flujo | Resultado observado |
|---|---|
| Alta local | El formulario creó un solo proyecto, abrió su Resumen y mostró la ubicación elegida. La carpeta contenía el manifiesto activo del proyecto. |
| Edición en IRIS | Se confirmó la descripción de QA y el estado En curso. Al recargar desde IRIS, el resumen mostró ambos valores. |
| Copia y vista previa | El selector y el panel de confirmación aceptaron `nota-qa-guardado.txt`. La copia local coincidió con el SHA-256 del archivo original. El visor mostró el texto ficticio. |
| Recuperación tras un traslado | Se movió la carpeta dentro del directorio temporal de QA. Después de actualizar Archivos, SofLIA informó que la ubicación anterior faltaba y ofreció vincular la carpeta. Seleccionar la nueva ruta restauró el archivo y habilitó Añadir archivo. |
| Reapertura | Se reinició el proceso de Electron con el mismo perfil. La sesión recuperada cargó el listado. El proyecto conservó la descripción, el estado y la nueva ruta. La vista previa volvió a mostrar el contenido del TXT. |

Al retomar el perfil tras una pausa, la compilación de Proyectos mostró la pantalla de inicio de sesión. Se autenticó la cuenta para ejecutar el recorrido. El cambio de inactividad de siete días se mantiene en la rama `codex/persist-desktop-session`. La reapertura anterior verifica un reinicio inmediato de la compilación de Proyectos.

### Tareas, hitos, páginas, ciclos, métricas y actividad

En la compilación autenticada de Empresa Demo quedó guardado el hito **QA - Validación de la entrega**, con objetivo el 16 de diciembre de 2026. Se guardaron desde el navegador las páginas WCAG de W3C y HTML de MDN. El listado de Proyectos mostró ambos marcadores tras cerrar el navegador. La consulta de sólo lectura a IRIS confirmó un hito y dos páginas activas en el proyecto de QA.

Antes de las migraciones remotas, la creación de equipo informó un contrato de base ausente. IRIS confirmó que falta `hub_create_project_team_v1` y que el proyecto de QA sigue sin equipo. Nueva tarea mostró el requisito y mantuvo deshabilitado Guardar tarea. Métricas mostró Sin tareas, 0 tareas y 0 vencidas. Actividad mostró el estado vacío y se comprobó que IRIS no tenía eventos para este proyecto. La tabla de actividad existe con RLS; la instalación consultada no tenía políticas de esa tabla ni disparadores de las escrituras probadas.

Se añadió en el worktree un formulario de ciclo, un contrato de creación con permisos del proyecto y del equipo, el registro de actividad de las escrituras federadas y el desglose de tareas por responsable. Las 71 comprobaciones con PostgreSQL efímero cubrieron reejecución, rollback, duplicados, fechas inválidas y dos actores, además del aislamiento entre organizaciones. Las 137 pruebas dirigidas comprobaron el servicio, IPC, transporte y vistas. La compilación local se reconstruyó y mostró el nuevo mensaje de Ciclos cuando falta equipo.

El smoke de Electron creó y editó una tarea, añadió un comentario, guardó un hito, creó un ciclo y guardó otra tarea con ese ciclo y un responsable. Después de reabrir la tarea, el ciclo y el responsable seguían seleccionados. Se comprobaron el recuento por responsable y el autor del ciclo en Actividad. El smoke usa datos ficticios. El recorrido completo pasó tras ajustar el selector de la sección plegable Más opciones y excluir los cambios del reporte de cobertura de la recarga del fixture.

La compuerta `npm run verify:pr` de esta revisión terminó con 7.905 pruebas aprobadas y 5 omitidas. La cobertura en 2.785 fuentes fue de 64,97 % de líneas, 62,92 % de sentencias, 59,67 % de funciones y 56,53 % de ramas.

### Verificación autenticada después de aplicar las migraciones

Con autorización expresa, se aplicaron en IRIS las migraciones de equipos y de ciclos y actividad. El historial remoto confirmó `20261209210529 hub_project_team_creation` y `20261209210538 hub_project_cycles_activity`. Las comprobaciones de catálogo devolvieron las dos funciones de alta, cinco disparadores de actividad y cuatro políticas de lectura nuevas. El registro empieza con las escrituras realizadas desde su instalación.

Después de la aplicación, IRIS confirmó RLS habilitado en ciclos y actividad, ausencia de políticas de escritura directa en ambas tablas y ausencia de permiso de ejecución directa sobre la función del disparador para los roles de cliente.

- Se creó el equipo privado **QA SofLIA - Flujos del proyecto** y se asignó al proyecto de QA.
- Se creó **QA - Ciclo de validación**, activo del 9 al 16 de diciembre de 2026.
- Se guardaron **QA - Validar archivo y páginas vinculadas** en Por hacer y **QA - Revisar métricas y actividad del ciclo** en Completada. Las dos tareas tienen el mismo ciclo y el propietario del proyecto como responsable. El filtro Ciclo devolvió ambas, y una consulta de sólo lectura en IRIS confirmó los vínculos y la fecha de finalización de la segunda tarea.
- Tras salir al listado y volver a abrir el proyecto, la interfaz mostró el ciclo activo y Métricas mantuvo 50 % de avance, dos tareas asignadas al usuario y cero vencidas. Actividad mostró dos altas de tarea, el alta del ciclo y la actualización del proyecto al asignar el equipo, todas con el autor autenticado.
- Tras añadir el desglose por ciclo y reiniciar Electron, la sesión se restauró. Métricas mostró **QA - Ciclo de validación** con **1 de 2 completadas · 50 %**. Actividad volvió a mostrar los mismos registros. Pasaron las 55 pruebas dirigidas de la vista y el backend directo, además de typecheck, lint incremental y la compilación.
- La revisión con el desglose por ciclo completó `npm run verify:pr` con 7.905 pruebas aprobadas y 5 omitidas. El verificador aprobó el 64,98 % de líneas en 2.785 fuentes.
- El indicador del listado lateral mostró 0 %. Ese indicador toma el valor persistido de la ficha del proyecto. Las métricas verificadas se calculan a partir de las tareas.

## Revisión adversarial

Se comprobó que el canal de recuperación sólo recibe el identificador del espacio y del proyecto. Se verificó la pertenencia del manifiesto, la vigencia del ámbito y la preservación del destino ya disponible. El guardado de edición usa la revisión del formulario y avanza la revisión de IRIS. Los listados conservan datos ya cargados ante un error en la página siguiente.

El canal de ciclos recibe fechas, nombre y los identificadores de ámbito. La base determina el actor y el equipo. La prueba de acceso negó la inserción directa en ciclos y actividad y la lectura desde otra organización. Un colaborador del proyecto pudo registrar una evidencia con su identidad y siguió sin ver los ciclos del equipo privado. Se contrastó el estado activo de ciclo con la restricción real de IRIS, que usa `active`.

Las pruebas automatizadas de mutación usaron datos de QA, diálogos simulados y almacenamiento temporal. La escritura con la cuenta autorizada se verificó en IRIS sobre el nuevo proyecto de QA. Quedan por certificar la escritura con una segunda cuenta autorizada y la conexión OAuth real de Drive y OneDrive. El cambio queda en el worktree de auditoría para su integración.
