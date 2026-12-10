## Purpose

Sustituir las intervenciones SQL del QA por consulta y edición administrativa autorizada de la misma sesión académica, conservando la preparación y los permisos por organización.

## ADDED Requirements

### Requirement: Asignaciones independientes visibles
El sistema SHALL distinguir al instructor del curso del instructor de cada sesión sin conceder permisos por coincidencia de curso. Los mensajes SHALL ajustarse al rol y omitir información privada.

#### Scenario: Curso reasignado con sesión anterior
- **WHEN** un instructor puede programar el curso pero otra cuenta tiene la sesión
- **THEN** la ficha explica la asignación independiente y solicita intervención administrativa sin abrir el aula ajena

#### Scenario: Administrador consulta
- **WHEN** un administrador activo de la organización consulta una sesión
- **THEN** ve ambos instructores, elegibilidad y los últimos cambios con actor y fecha

### Requirement: Reasignación elegible y conservación
El sistema SHALL permitir únicamente al propietario o administrador activo reasignar una sesión scheduled de Video SDK sin actividad ni invitaciones vigentes a un instructor activo y habilitado de la misma organización, previa confirmación. SHALL conservar ID, curso, duración, plantilla, preparación y configuración audiovisual.

#### Scenario: Instructor nuevo obtiene acceso
- **WHEN** el administrador confirma el cambio de una sesión elegible
- **THEN** el nuevo instructor accede desde Academy y Hub y el anterior pierde las facultades derivadas de esa sesión, conservando solo otros permisos legítimos

#### Scenario: Permiso o destino inválido
- **WHEN** un alumno, instructor sin administración, cuenta de otra organización o destino inactivo/no habilitado intenta el cambio
- **THEN** se deniega sin modificar la sesión ni generar una auditoría de éxito

### Requirement: Reprogramación coherente
El sistema SHALL permitir al administrador reprogramar una sesión elegible, aunque su horario scheduled haya vencido, a un instante futuro con zona explícita. SHALL conservar su duración y mostrar el mismo instante en Academy y Hub.

#### Scenario: Volver a próximas
- **WHEN** se confirma un nuevo horario futuro de una sesión vencida elegible
- **THEN** la misma sesión vuelve a Próximas con el nuevo horario y permite preparar el aula en Hub

#### Scenario: Estado o dependencias incompatibles
- **WHEN** la sesión está live, ended o cancelled, usa Zoom legado, tiene actividad o una invitación/reserva de calendario
- **THEN** se rechaza la edición con motivo y siguiente paso sin cambiar los datos

#### Scenario: Fecha inválida
- **WHEN** se envía una fecha pasada, malformada o una hora local ambigua/inexistente
- **THEN** el sistema solicita una fecha futura inequívoca

### Requirement: Conflictos y auditoría atómicos
El sistema SHALL comparar la versión leída antes de escribir y registrar actor, organización, instante, zona, valor anterior y posterior en la misma transacción. No SHALL publicar credenciales en el historial.

#### Scenario: Edición simultánea
- **WHEN** dos administradores confirman la misma versión o cambia el estado entre lectura y escritura
- **THEN** una edición obsoleta recibe conflicto, la interfaz permite recargar y no se pierde el cambio ganador

#### Scenario: Auditoría indisponible
- **WHEN** falla el registro de auditoría
- **THEN** se revierte también la edición y no se informa éxito


### Requirement: Inicio y cierre auténticos de Video SDK
El sistema SHALL registrar el estado académico a partir de eventos firmados de la cuenta y aula autorizadas. Emitir un token o conectar el SDK local no SHALL marcar por sí solo la sesión como live. Los duplicados y eventos fuera de orden no SHALL reabrir estados terminales ni cerrar una instancia posterior.

#### Scenario: Conexión antes de la confirmación
- **WHEN** el SDK informa conexión y Academy aún mantiene scheduled
- **THEN** Hub distingue video conectado de inicio académico pendiente y ofrece actualizar la confirmación

#### Scenario: Inicio confirmado
- **WHEN** llega session.started con firma, cuenta, nombre y clave del aula válidos
- **THEN** Academy muestra En vivo y Finalizar sesión y Hub muestra la confirmación académica al actualizarse, conservando el mismo ID y preparación

#### Scenario: Evento no autorizado
- **WHEN** la firma falta, está vencida o fue alterada, o cuenta/aula/proveedor no coinciden
- **THEN** no se modifica ninguna sesión y se rechaza sin publicar credenciales

#### Scenario: Duplicación y cierre tardío
- **WHEN** se repite un evento, llega un inicio después del fin de la misma instancia o el fin de una instancia anterior
- **THEN** el resultado es idempotente y no deshace un cierre ni cierra una instancia más reciente

#### Scenario: Conexión fallida o cierre confirmado
- **WHEN** el SDK falla o Academy confirma ended/cancelled
- **THEN** Hub no muestra un inicio exitoso y en el caso terminal libera la llamada sin permitir reconexión desde una respuesta tardía

### Requirement: Compatibilidad del estado del estudio
El sistema SHALL negociar el estado académico sin alterar la forma de las respuestas para clientes antiguos ni crear permisos de escritura de estado para participantes.

#### Scenario: Negociación y recuperación
- **WHEN** Hub actualizado solicita lifecycle y llega una confirmación tardía o se recupera una lectura fallida
- **THEN** recibe el estado autorizado vigente mediante la API y las invalidaciones existentes, mientras un cliente anterior recibe su contrato original
