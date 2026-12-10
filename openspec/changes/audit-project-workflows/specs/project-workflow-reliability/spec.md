## ADDED Requirements

### Requirement: Recuperación de archivos de un proyecto

El módulo SHALL permitir asociar a este equipo una carpeta existente con un manifiesto activo que corresponda al proyecto actual, si el usuario dispone de permiso de escritura y falta la ubicación local.

#### Scenario: Carpeta del proyecto disponible en otro perfil
- **WHEN** se selecciona una carpeta local con el manifiesto del proyecto abierto
- **THEN** SofLIA guarda la ubicación para el perfil actual y muestra sus archivos

#### Scenario: Otra carpeta, otro proyecto o sesión cambiada
- **WHEN** la ubicación seleccionada no pertenece al proyecto vigente
- **THEN** SofLIA rechaza la asociación y conserva la ubicación anterior

### Requirement: Listado y avance de proyectos

SofLIA SHALL mostrar las páginas siguientes manteniendo el espacio autorizado y SHALL calcular el avance con tareas completadas.

#### Scenario: Proyectos en varias páginas
- **WHEN** el servidor entrega un cursor posterior
- **THEN** el usuario puede cargar esa página y abrir sus proyectos dentro de la organización activa

#### Scenario: Tarea cancelada
- **WHEN** una tarea está cancelada
- **THEN** no incrementa las tareas completadas ni las vencidas

### Requirement: Edición verificable del proyecto

Un propietario o administrador SHALL poder cambiar los datos básicos del proyecto con la confirmación vigente y la revisión observada.

#### Scenario: Revisión obsoleta
- **WHEN** el proyecto cambia después de abrir el editor
- **THEN** se conserva el borrador y se solicita actualizar el proyecto antes de sobrescribir datos

### Requirement: Apertura de páginas guardadas desde el detalle

El detalle de una página guardada SHALL mostrar su dirección web saneada, incluso si solo está en la referencia externa de la evidencia. Las colecciones SHALL conservar las direcciones y el contenido de sus páginas capturadas.

#### Scenario: Página guardada con referencia externa
- **WHEN** el usuario abre el detalle de una página que solo tiene una referencia externa web válida
- **THEN** el detalle muestra la dirección saneada y ofrece abrirla en el navegador integrado si está disponible
- **AND** la acción de abrir cierra el detalle

### Requirement: Creación de ciclos del equipo principal

SofLIA SHALL permitir que un administrador del proyecto que también administra su equipo principal cree un ciclo con un nombre y un intervalo de fechas válido. IRIS SHALL comprobar el proyecto, el equipo y el actor antes de guardar.

#### Scenario: Ciclo del equipo del proyecto
- **WHEN** una persona con ambos permisos confirma un ciclo con fechas válidas
- **THEN** el ciclo queda disponible para asignar tareas de ese equipo

#### Scenario: Proyecto sin equipo o acceso insuficiente
- **WHEN** falta el equipo principal o la persona carece de uno de los dos permisos
- **THEN** SofLIA no ofrece la creación e IRIS rechaza la escritura

### Requirement: Actividad y métricas del proyecto

IRIS SHALL registrar las escrituras confirmadas desde el Hub con un actor verificado. La vista de Actividad SHALL mostrar la acción, la fecha y el nombre visible del actor cuando esté disponible. Métricas SHALL mostrar la carga de tareas por responsable y el avance por ciclo visible a partir de las tareas del proyecto.

#### Scenario: Hito, página, ciclo o tarea confirmado
- **WHEN** se guarda el cambio con un actor verificado
- **THEN** la actividad corresponde al proyecto y no incluye el texto editado ni la dirección de la página

#### Scenario: Avance de un ciclo
- **WHEN** un ciclo visible tiene tareas en el proyecto
- **THEN** Métricas muestra el avance calculado solo con las tareas de ese proyecto y ciclo
- **AND** las tareas canceladas quedan fuera del avance
