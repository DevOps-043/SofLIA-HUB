## Purpose

Guiar la programación de cursos híbridos hacia su plantilla aprobada o la sesión ya vinculada, conservando identidad y preparación y evitando duplicados antes de contactar al proveedor.

## ADDED Requirements

### Requirement: Preparación automática confirmada
El sistema SHALL guardar la preparación completa de la plantilla aprobada en la
misma transacción de creación del aula, con acuse temporal y revisiones de origen.
Una preparación ausente o distinta SHALL revertir la creación. Un reintento MUST
NOT crear otra sesión ni sobrescribir el contenido de una ya vinculada.

#### Scenario: Nueva sesión preparada
- **WHEN** un instructor autorizado programa una plantilla aprobada y sus archivos se copian correctamente
- **THEN** Academy y Hub muestran la misma preparación y el mismo acuse del ID nuevo sin envío manual

#### Scenario: Preparación incompleta o archivo fallido
- **WHEN** el estado inicial no coincide con la plantilla o falta un archivo
- **THEN** no se confirma sesión, credenciales, vínculo ni acuse y se conserva la reserva para recuperación segura

#### Scenario: Reintento o modificación posterior
- **WHEN** la respuesta se pierde o el instructor modifica después la preparación
- **THEN** se recupera el vínculo existente, se distingue el contenido modificado y no se vuelve a importar automáticamente

#### Scenario: Privacidad y compatibilidad
- **WHEN** un participante, tenant ajeno o cliente anterior consulta la sesión
- **THEN** no recibe preparación privada ni un campo no negociado; la fecha histórica desconocida no se inventa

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

### Requirement: Recuperación explícita de lecturas y origen del título
Academy SHALL explicar que el título normal del aula procede de la plantilla aprobada y cuándo requiere un título abreviado. Un fallo de carga SHALL ofrecer reintentar la lectura correspondiente sin repetir una programación, decisión o activación. Los errores de red y respuestas no interpretables SHALL tener mensajes comprensibles, sin afirmar una causa remota no verificada.

#### Scenario: Carga transitoria
- **WHEN** falla la lista o el detalle de un taller
- **THEN** el usuario recibe un mensaje recuperable y puede reintentar la lectura conservando selección y sin emitir una mutación

#### Scenario: Título procedente de la plantilla
- **WHEN** se programa una plantilla con título válido
- **THEN** la interfaz explica y conserva ese título en Academy/Hub; una plantilla histórica demasiado larga exige un título de aula explícito

### Requirement: Reproducción aislada por fuente
El reproductor SHALL renovar su estado de carga, error y activación cuando cambia el proveedor o identificador de fuente. La cobertura sintética de MP4 y embebidos MUST NOT declararse como reproducción de los videos reales del taller.

#### Scenario: Misma identidad textual con proveedor distinto
- **WHEN** cambia YouTube a Vimeo conservando el mismo identificador textual válido para ambos
- **THEN** no se heredan el error ni la activación del proveedor anterior
