# Revisión adversarial local

Estado: revisión propia ejecutada; revisión independiente pendiente antes de archivar. No se archivó el cambio.

Hipótesis intentadas y evidencia:

- Cambiar el curso otorga el aula → refutado con API real y SQL sintético; diagnóstico solo de nombres, sin preparación/token.
- Rol/organización manipulados → esquema estricto, actor de Auth, RPC exclusivo service_role; pruebas negativas de miembro, alumno, otro tenant, organización inactiva y cuenta bloqueada.
- Destino revocado tras leer la UI → revalidación bajo bloqueo de membresía, habilitación y cuenta; pruebas de destino inactivo, bloqueado, ajeno y no habilitado.
- Una escritura pierde cambios ajenos → revisión monotónica por trigger en todas las actualizaciones, fila bloqueada y CAS. Dos solicitudes con la misma versión dejan un ganador y una auditoría. PGlite serializa consultas; falta medir contención con varias conexiones PostgreSQL reales.
- Se pierde la preparación al reprogramar → igualdad de binding, JSON completo de estudio, duración y credenciales antes/después; acceso de Hub conserva preparación y firma para el mismo ID.
- Una invitación aparece con el horario anterior → reserva bajo el mismo bloqueo y comparación de instructor/horario; edición bloqueada si existe reserva, incluso sin ID remoto.
- Recuperación de calendario cancela también la clase → hallazgo corregido: el endpoint y la UI aceptan cancelar invitación de una sesión scheduled, conservando estado. Proveedor simulado en regresión.
- Fallo de auditoría deja sesión cambiada → trigger sintético provoca excepción y prueba verifica rollback de instructor/revisión.
- Grants predeterminados permiten borrar auditoría → revoke explícito también a service_role y grant solo SELECT/INSERT; clientes públicos no leen ni mutan.
- Error de infraestructura se presenta como conflicto → reserva usa clasificación de errores propios; desconocidos son 503 y exigen recarga.
- Selector de página envía formulario accidentalmente → Pagination declara type=button.

Límites: tokens Video SDK emitidos antes de una revocación conservan su vigencia del proveedor; cada apertura vuelve a autorizarse. No se probó una conexión audiovisual real, revocación de un cliente ya conectado ni entrega de calendario real. El estado live desfasado continúa abierto. No hubo producción, despliegues, mensajes ni mutaciones remotas.


## Fase 2 · revisión de ciclo Video SDK

Revisión propia con regresiones locales; sin revisión independiente ni archivo.
Se revisaron firma/cuenta/clave/nombre/proveedor, permisos SQL, eventos duplicados
fuera de orden y estados terminales. El registro por instancia conserva el ID
del aula. La lectura negociada mantiene el contrato anterior y no acepta escritura
de estado desde Hub. Realtime solo invalida con filtro del ID; el contenido vuelve
a pasar por API autorizada.

Hallazgos corregidos y comprobados: errores de grabación/control comunicaban true
sin connected real; cierre confirmado por webhook podía causar 409 falso en Finalizar;
snapshots tardíos podían revertir live/cerrado por compartir revisión del contenido;
cierre dejaba previsualizaciones montadas. El nuevo estado terminal desmonta el
estudio completo y cancela autorizaciones pendientes. Se conservan pruebas de
fallo del proveedor sin escritura local y de estado competidor distinto con 409.

Riesgo residual: configuración/suscripción real no validada, entrega/latencia de
Zoom no medida, PGlite serializa consultas y no representa contención de varias
conexiones. El estado final no se reabre; si todos salen Video SDK emite fin y
hará falta otro flujo autorizado para una nueva aula. La transición no acredita
que grabación o chat estén listos. Véase fase2-verification.md.
