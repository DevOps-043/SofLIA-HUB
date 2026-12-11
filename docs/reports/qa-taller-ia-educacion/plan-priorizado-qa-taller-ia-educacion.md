# Plan priorizado del QA · Taller de IA en la educación

**Fase informativa · 10 de diciembre de 2026 · Producción**

**Taller** «IA en la educación: diseña una actividad de aula» · SofLIA (`soflia`).

La incongruencia que más detuvo el QA fue la separación entre **el instructor del curso y el instructor de una sesión ya programada**. AlexEM pudo seleccionar el taller después de la reasignación del curso, pero la ficha de la sesión le denegó el acceso. El usuario tuvo que reasignar la sesión en la base de datos y cambiar su horario dos veces para devolverla a «Próximas». La primera entrega de producto debe permitir que un administrador autorizado resuelva ambos casos desde Academy y que el instructor pueda continuar desde Hub.

La [matriz de QA de producción](qa-taller-ia-educacion.md) conserva los resultados por plataforma, rol, organización y hora CDMX. Sus secciones de seguimiento ya registran las intervenciones de base de datos, aunque no las agrupan como problemas de producto. Para leer el estado final, consulta las filas más recientes de cada caso. La revisión 1 y su preparación están confirmadas en Academy y la preparación se vio en Hub. El envío de la revisión nueva, el estado en vivo de Academy y las pruebas con participantes siguen abiertos. [Architect](https://soflia-coursegen.netlify.app/soflia/admin/artifacts/4047ad33-da73-445b-bdda-4f1aa69ac878) · [Ficha de la sesión QA en Academy](https://soflia.ai/soflia/instructor/in-live/61eac917-2a6c-43ac-bf3b-cb7579df76de).

## 1. Intervenciones directas en base de datos y prioridad

**P0** bloquea el flujo principal en producción. **P1** bloquea una parte del flujo, impide una validación necesaria antes del cierre o dificulta recuperarse. **P2** afecta claridad o cobertura complementaria. Las prioridades son propuestas para este taller.

| Orden | Intervención registrada | Qué permitió comprobar | Flujo de producto que debe cubrirla | Matriz de QA |
|---|---|---|---|---|
| 1 · P0 | **Academy · consulta de solo lectura** para comparar instructor del curso, instructor de la sesión, membresía y habilitación. | AlexEM era miembro activo, estaba habilitado en In Live y era instructor del curso. La sesión pertenecía al taller, tenía otro instructor y AlexEM carecía de asignación como alumno. | Mostrar al administrador el instructor del curso y el de la sesión, el estado de In Live y el motivo del bloqueo. En la ficha, explicar al instructor que la sesión pertenece a otra cuenta, con información ajustada a su rol. | «Confirmación de la asignación mediante consulta de solo lectura». |
| 2 · P0 | **Academy · consulta previa y actualización de una sesión** para reasignarla a AlexEM. | Se comprobó que seguía programada, con plantilla, preparación y Video SDK, y con cero asignaciones vigentes. La actualización devolvió una fila. Después, AlexEM pudo abrir la ficha. | Ofrecer «Cambiar instructor de la sesión» a un administrador autorizado. Al reasignar el curso, hacer visible el efecto sobre cada sesión existente. Comprobar elegibilidad, conservar el aula y registrar quién hizo el cambio. | «Precondiciones de la sesión histórica para la reasignación QA» y «Acceso después de reasignar la sesión». |
| 3 · P0 | **Academy · dos actualizaciones del horario** de la misma sesión. | Se movió del 8 dic 08:20 al 9 dic 20:01 y después al 10 dic 08:43 CDMX. La última vez reapareció en «Próximas» y «Preparar aula» abrió el estudio. | Ofrecer «Reprogramar» con hora y zona visibles. Definir y mostrar si una sesión programada cuyo horario pasó puede reprogramarse, retomarse o requiere otra acción. Reflejar fecha y estado en Academy y Hub. | «Reprogramación y reanudación del QA» y «Apertura del estudio de Hub». |
| 4 · P1 | **Architect · ejecución de migración informada por el usuario**. | Tras ejecutar `20261121010000_coordinated_material_retries.sql`, el reintento dirigido siguió fallando. No se confirmó el error exacto de la reserva en producción. | Separar el conflicto de estado, el límite de concurrencia y una falla de infraestructura. Mostrar al usuario una acción de recuperación y a soporte una referencia. El despliegue de migraciones corresponde a operación. | «Verificación después de subir la corrección» y «Reintento después de ejecutar la migración». |

### Criterios de aceptación prioritarios

- **Asignación y acceso.** Un administrador de SofLIA puede reasignar una sesión programada a un instructor activo y habilitado. El mismo ID, plantilla, preparación, duración y configuración audiovisual siguen vinculados. El nuevo instructor abre la ficha y Hub con su propia cuenta. La cuenta anterior pierde las facultades de instructor derivadas de esa sesión, sujetas a los permisos que conserve por su rol. Una cuenta sin autorización o de otra organización recibe una denegación. Si el estado o el instructor cambió entre la lectura y la confirmación, se informa el conflicto y se vuelve a consultar la sesión.
- **Reprogramación.** Un administrador autorizado puede ajustar la hora de una sesión elegible y ver el nuevo inicio en la zona seleccionada. Academy y Hub muestran el mismo horario y la misma sesión. Hub permite llegar a «Preparar aula» desde «Próximas». El cambio conserva los datos del aula, queda auditado y se refleja en las invitaciones existentes cuando corresponda. Se comprueban los estados programado, horario vencido, en vivo, finalizado y cancelado antes de definir qué acciones se ofrecen.
- **Trazabilidad.** El administrador puede identificar qué se cambió, cuándo y por quién desde el flujo autorizado. Instructor y soporte pueden distinguir falta de acceso, conflicto de estado y fallo técnico mediante mensajes acordes con sus permisos.

## 2. Errores y bloqueos restantes

| Prioridad y frente | Resultado de QA | Cambio esperado y evidencia de cierre |
|---|---|---|
| **P0 · Hub → Academy · estado en vivo** | El 10 dic, 08:41–08:46 CDMX, Hub mostró «Sesión conectada», «Verificando grabación…» y «Conectando chat…». Academy pasó de «Próximamente» a «Horario en curso · sin iniciar» y nunca mostró «Finalizar sesión» durante la observación. El origen técnico del desfase sigue sin confirmarse. | Definir qué confirmación de Video SDK hace que Academy registre el inicio y qué se muestra mientras la conexión o la grabación siguen pendientes. Probar el inicio real con AlexEM y comprobar «Reunión · En vivo», «Abrir Soflia Hub» y «Finalizar sesión» en la misma ficha. Cubrir fallo de conexión, confirmación tardía, reintento y cierre. [Recorte de Academy](academy-estado-sin-iniciar.jpg). |
| **P1 · Academy · programación híbrida** | «Programar sesión» aceptó seleccionar el curso y rechazó el envío con «Selecciona una plantilla aprobada en Talleres híbridos». La revisión 1 llevaba a una sesión existente. La plantilla nueva quedó bloqueada en Architect. | Guiar al instructor desde In Live a la plantilla apta o a la sesión ya vinculada. Hacer visible cuándo se requiere otra plantilla aprobada. Verificar que los reintentos no duplican reuniones ni reemplazan el vínculo histórico. |
| **P1 · Architect · aprobación y regeneración selectiva** | La pantalla mostró cuatro lecciones generadas, cero errores y «QA aprobado», pero «Publicar» siguió deshabilitado. La corrección desplegada identificó `DIALOGUE` de la lección 1.1 como perteneciente a otra distribución. El reintento de ese único componente no pudo reservarse. | Alinear el estado visible con la validación de vigencia. Permitir corregir el componente señalado desde el estado real del paquete y validar el resultado. Verificar qué error devuelve la reserva antes de atribuirlo a la migración. Comprobar que «Publicar» se habilita y que permanecen el MP4 interno y las cuatro asignaciones de video. |
| **P1 · Academy → Hub · apertura y autenticación** | El enlace no abrió el aula en los intentos observados desde Chrome. El navegador integrado mostró «El protocolo no está permitido». Hub también presentó un estado de agenda que pedía iniciar sesión. La ruta nativa de Hub sí abrió el estudio después de reprogramar. | Verificar el enlace desde Academy en un navegador compatible y el retorno después de iniciar sesión en Hub. Donde el protocolo esté bloqueado, ofrecer una ruta nativa permitida y un mensaje que indique el siguiente paso. Confirmar el aula y la identidad con la misma cuenta. |
| **P1 · Academy y Hub · preparación** | En la revisión 1 se confirmó el vínculo de entrega en Academy y se observó el plan de 90 minutos en Hub. El literal y la hora del acuse histórico no están registrados. La carga automática para una sesión nueva sigue pendiente. | Verificar por separado entrega registrada en Academy y contenido abierto en Hub. Al programar una plantilla nueva, comprobar primero la carga automática. Si el flujo exige un envío manual, registrar un solo envío al ID nuevo, con el acuse literal y la hora. |
| **P1 · Hub y Academy · privacidad y aislamiento** | Falta la comprobación con participante QA y con Empresa Demo. El QA en vivo observado tenía cero participantes conectados. | Con participante QA inscrito y perfil separado, verificar que aparece solo el material sintético compartido durante la prueba y que notas y respuestas reservadas siguen privadas. Con una cuenta QA de Empresa Demo, comprobar ausencia en agenda y denegación del enlace directo. Registrar la plataforma, el mensaje y la referencia si aparece. Este caso condiciona el cierre del QA. |
| **P2 · Architect y Academy · regresiones y mensajes** | La generación del plan con IDs se recuperó con `INSTRUCTIONAL_PLAN` v1.0.1. La revisión 1 se aprobó tras el rechazo inicial del MP4. Persisten cobertura pendiente de reproducción, un «Failed to fetch» transitorio y la diferencia entre el título solicitado y el título visible. | Confirmar que el plan conserva los IDs, que se reproducen el MP4 interno y los videos de YouTube, y que el origen del título resulta visible. Si se necesita cobertura Vimeo, usar un caso sintético autorizado aparte. Reabrir el fallo de carga si vuelve a reproducirse y conservar su referencia de soporte cuando exista. |

## 3. Orden de resolución y nueva pasada de QA

1. **Academy primero.** Diseñar y validar la consulta de asignaciones, la reasignación de sesión y la reprogramación como un flujo administrativo coherente. Es el trabajo que sustituye las intervenciones de SQL que permitieron avanzar el QA.
2. **Con el aula accesible, verificar el ciclo real en Hub y Academy.** Preparar, conectar, comprobar la confirmación del inicio y cerrar desde el rol autorizado. Probar tanto la agenda nativa como el enlace de Academy y guardar solo evidencia recortada.
3. **Recuperar la publicación nueva en Architect.** Resolver la reserva del reintento y la aprobación conjunta. Después, verificar en Academy la selección de la plantilla nueva, la programación de una sola sesión y la preparación en ambas plataformas.
4. **Completar el QA pendiente.** Ejecutar material compartido y aislamiento entre organizaciones con cuentas QA. Registrar una fila por verificación con plataforma, rol, organización, resultado esperado, resultado observado y hora CDMX. Guardar los mensajes exactos y omitir de las capturas los datos personales y el contenido reservado.

La fase se limita a documentación y priorización. El criterio de cierre de una futura implementación es que los actores autorizados puedan completar los casos P0 desde el producto y que la matriz contenga evidencia del estado en vivo, la preparación y los controles de privacidad.


## 4. Inicio de resolución local

La fase 1 implementa los tres flujos administrativos del primer P0 con el alcance
confirmado de sesiones sin actividad ni invitaciones vigentes. Consulta
[la cobertura, la evidencia faltante y los bloqueos](fase-1-resolucion-local.md).
El estado en vivo desfasado se conserva como siguiente P0. Producción sin modificar.


## 5. Resolución local del P0 de estado en vivo

La fase 2 incorpora confirmación auténtica de inicio/fin de Video SDK y estados
explícitos de confirmación pendiente en Hub. Consulta [cobertura y pendientes](fase-2-inicio-en-vivo.md).
El cierre local no acredita aún la pasada audiovisual de producción. El siguiente
paso de QA es comprobar esta corrección con suscripción real bajo autorización
operativa; después continúan los P1 de Architect, programación, acceso y privacidad.

## 6. Resolución local del P1 de reserva en Architect

La fase 3 corrige la reserva de la regeneración selectiva de **Diálogo con SofLIA
de la lección 1.1**, incluida la reapertura coherente desde un paquete aprobado.
Se retira QA al corregir, se conservan videos/componentes ajenos y se distinguen
conflictos, capacidad e infraestructura. Consulta [cobertura y pendientes](fase-3-reintento-dialogo-architect.md).

El error exacto del RPC original, la generación real, nueva aprobación y la
habilitación de Publicar siguen pendientes de una pasada operativa autorizada.
La implementación local no cambia el resultado histórico en producción ni cierra
los P1 de programación, apertura/autenticación, preparación y privacidad.

## 7. Resolución local del P1 de programación híbrida en Academy

La fase 4 conecta **Programar sesión** de In Live con la plantilla aprobada o
la sesión ya vinculada del curso. La guía se consulta antes de enviar; una
reserva única por plantilla antecede a los efectos del proveedor. Los vínculos
históricos se conservan y otra fecha/revisión no crea una reunión sustituta.
Consulta [casos cubiertos, evidencia y bloqueos](fase-4-programacion-hibrida-academy.md).

Queda pendiente la pasada real después de un despliegue autorizado y la nueva
entrega aprobada desde Architect. Continúan los P1 de apertura/autenticación,
preparación y privacidad, además del QA audiovisual real de fases 1/2.

## 8. Resolución local del P1 de apertura y autenticación

La fase 5 corrige el bloqueo del enlace nativo dentro del navegador integrado
desde el origen Academy configurado. Hub conserva el aula durante el login y
retira la petición solo tras confirmar su descarte, sin borrar otra más reciente.
Academy ofrece una guía accesible para permitir apertura, usar la misma cuenta
o recuperar la sesión desde la agenda nativa. El enlace no concede permisos ni
comparte credenciales. Consulta [cobertura y evidencia local](fase-5-apertura-autenticacion.md).

El código está verificado localmente en Academy y Hub; **no desplegado** en esta
fase. Falta el recorrido Chrome/Windows → instalación actualizada → login real
→ misma aula, con cuenta QA confirmada y cuenta de otra organización denegada.
Estar en main no actualiza Hub instalado. Continúan preparación automática nueva,
privacidad/aislamiento, el ciclo audiovisual pendiente del webhook y los P2.

## 9. Resolución local del P1 de preparación automática

La fase 6 conserva el depósito automático al programar una plantilla nueva,
refuerza su integridad transaccional y añade acuse visible para el instructor en
Academy y Hub. Un fallo de preparación/archivo no confirma una sesión parcial.
Los reintentos consultan el vínculo existente y preservan trabajo posterior.
Consulta [cobertura, evidencia y límites](fase-6-preparacion-automatica.md).

El P1 está implementado localmente. Falta una plantilla nueva real aprobada,
migración/despliegue autorizados y verificar la carga automática sin envío manual
con la misma cuenta en ambas aplicaciones. No se reenvió contenido ni se alteró
la sesión histórica. Siguen privacidad/aislamiento con participante QA y Empresa
Demo, apertura/login operativo, webhook audiovisual y P2.

## 10. Resolución local del P1 de privacidad y aislamiento

La fase 7 verifica publicación selectiva y aislamiento mediante rutas reales,
snapshot, transporte y UI con identidades/tenants sintéticos. Corrige quizzes
inactivos en payload y respuestas obsoletas durante firma, consulta de acuse o
cambios de permisos. Filtro de agenda/tenant y exclusión de notas/guía ya correctos
en los casos cubiertos. [QA-F7-01 a QA-F7-08](fase-7-privacidad-aislamiento.md).

Sin despliegue ni SQL remoto. Mantener separados: plantilla real/preparación
automática nueva, apertura/login instalado, participante QA/Empresa Demo, webhook,
publicación regenerada de Architect y P2 de medios/título/errores transitorios.
El bloqueo Zoom sigue con el compañero. Las copias de consulta del repositorio
original permanecen intactas; la evidencia actual está en este worktree.

## 11. Resolución local del P2 de recuperación, título y medios

La fase 7 quedó completa localmente y sus pruebas reales conservan su bloqueo.
La fase 8 continúa con los P2: recuperación explícita de cargas fallidas sin
duplicar efectos, origen del título aprobado visible y cambio de fuente del
reproductor sin heredar activación/error. MP4 sintético reproducido en Chromium;
YouTube/Vimeo con contratos y respuestas simuladas. [QA-F8-01 a QA-F8-06](fase-8-recuperacion-titulo-medios.md).

La siguiente pasada de cierre requiere evidencia operativa: nueva publicación
aprobada de Architect, plantilla/sesión nueva, instalación/login y perfiles QA
separados, reproducción de videos reales y webhook auténtico. Estas acciones no
se ejecutaron ni se autorizaron por inferencia. Originales intactos; documentación
vigente de esta continuación en los worktrees de QA.

## 12. Continuación de entrega autorizada

El usuario confirmó la aplicación de 20261211120000_hybrid_preparation_receipt.sql
en SofLIA Learning. Integrar fases 5–8 preservando los cambios recientes de main
y comprobar la publicación antes del QA operativo. La ejecución SQL se registra
por confirmación del usuario, sin una nueva ejecución ni comprobación remota.
[Seguimiento](../../../openspec/changes/qa-session-administration/reports/integracion-fases-5-8.md).

Entrega Academy confirmada: f45588869 en producción, Netlify ready/publicado
a las 16:49:43 CDMX del 11 dic. Hub se integra sin instalador; su gate global
con Python 3.12 llegó a cobertura y falló por tres timeouts (las tres suites
repetidas con un worker aprobaron 73/73). No se declaran aprobadas las métricas
de cobertura. Continúan distribución de Hub, QA operativo y revisión independiente.
