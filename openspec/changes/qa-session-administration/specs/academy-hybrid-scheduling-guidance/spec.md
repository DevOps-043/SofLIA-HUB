## Purpose

Guiar la programación de cursos híbridos hacia su plantilla aprobada o la sesión ya vinculada, conservando identidad y preparación y evitando duplicados antes de contactar al proveedor.

## ADDED Requirements

### Requirement: Diagnóstico previo por curso
Academy SHALL comprobar en servidor organización, actor y curso antes de ofrecer el flujo de programación. Un curso híbrido MUST NOT usar el formulario estándar y SHALL mostrar plantilla aprobada, sesión vinculada o el motivo de bloqueo con el siguiente paso autorizado.

#### Scenario: Curso normal
- **WHEN** el curso autorizado no es híbrido
- **THEN** se conserva la programación estándar y su idempotencia

#### Scenario: Plantilla elegible
- **WHEN** el curso híbrido activo tiene una plantilla de la revisión aprobada vigente sin sesión vinculada
- **THEN** In Live ofrece acceso directo a esa revisión y plantilla en Talleres híbridos

#### Scenario: Pendiente o indisponible
- **WHEN** falta aprobación, activación o no se puede comprobar el estado
- **THEN** se explica el siguiente paso, se permite refrescar y no se envía una programación estándar como alternativa

### Requirement: Sesión vinculada conserva identidad
El sistema SHALL mostrar la sesión histórica vinculada y MUST NOT crear otra por cambiar revisión, fecha o identificador de solicitud. La navegación y los mensajes SHALL ajustarse a los permisos sin exponer preparación privada ni credenciales.

#### Scenario: Plantilla ya programada
- **WHEN** existe un vínculo para la plantilla, incluso con sesión vencida o terminal
- **THEN** se conserva el mismo ID y preparación; se ofrece ver la sesión a quien tenga autoridad y se indica intervención administrativa a quien no la tenga

### Requirement: Reserva anterior al efecto externo
El sistema MUST reservar la plantilla atómicamente antes de copiar assets o crear la configuración del proveedor. Dos solicitudes concurrentes SHALL producir como máximo una reserva ganadora. Una solicitud ya reservada SHALL conservar actor, publicación y horario y no admitir datos distintos bajo la misma reserva.

#### Scenario: Solicitudes distintas
- **WHEN** dos solicitudes intentan programar la misma plantilla
- **THEN** solo la ganadora puede continuar al proveedor y la otra consulta o refresca el estado existente

#### Scenario: Respuesta perdida
- **WHEN** se pierde la respuesta de una programación confirmada
- **THEN** el siguiente intento consulta el vínculo y no crea otra reunión ni vuelve a importar la preparación

#### Scenario: Reserva incierta
- **WHEN** hay una reserva pendiente o incierta
- **THEN** se conserva su identidad para consulta/reconciliación y no se habilita otra reserva para eludirla

### Requirement: Aislamiento y autoridad
La lectura y reserva SHALL denegar actores no habilitados, cuentas o membresías inactivas, recursos ajenos y revisiones no vigentes. Los clientes públicos MUST NOT ejecutar los RPC privilegiados ni escribir reservas.

#### Scenario: Tenant o actor ajeno
- **WHEN** se consulta o programa desde otra organización o sin autoridad sobre el curso
- **THEN** no se devuelve el contenido del curso ni se crea una reserva o efecto externo
