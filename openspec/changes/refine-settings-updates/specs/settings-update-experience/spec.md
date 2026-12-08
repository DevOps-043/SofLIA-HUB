## ADDED Requirements
### Requirement: Versiones derivadas
El panel SHALL obtener la versión de la aplicación y el historial del CHANGELOG canónico, sin un catálogo de versiones mantenido en componentes.
#### Scenario: Nueva compilación
- **WHEN** cambia package.json y se añade una entrada en CHANGELOG.md
- **THEN** el panel muestra esa versión y sus notas sin cambiar React
#### Scenario: Notas entrantes
- **WHEN** el actualizador informa otra versión con notas
- **THEN** se integra una sola entrada de esa versión, preservando el historial instalado
### Requirement: Estado verificable
La interfaz SHALL distinguir no comprobado de al día y mostrar fallos de consulta, descarga e instalación.
#### Scenario: Servicio sin consultar
- **WHEN** el actualizador está idle o no disponible
- **THEN** no afirma que la versión instalada sea la última
#### Scenario: Fallo de descarga o reintento desde la notificación
- **WHEN** main rechaza la descarga o la nueva consulta mediante la respuesta a la solicitud
- **THEN** la notificación muestra el error y mantiene disponible Reintentar aunque main no emita un evento adicional
#### Scenario: Red suspendida durante una actualización
- **WHEN** la consulta o la descarga falla con `ERR_NETWORK_IO_SUSPENDED`
- **THEN** el servicio explica en español que la red se suspendió e indica reintentar al recuperar la conexión
- **AND** la notificación y Ajustes presentan el mismo mensaje y permiten volver a consultar
### Requirement: Iconografía y movimiento accesible
Menú, ajustes y navegador SHALL compartir iconos de Proyectos con respuesta hover, foco y pulsación, respetando movimiento reducido y disabled.
#### Scenario: Movimiento reducido
- **WHEN** el sistema solicita reduced-motion
- **THEN** los controles funcionan sin transformaciones ni animaciones de entrada

### Requirement: Notificación de descarga legible
La notificación global SHALL adaptar la tarjeta a la ventana y usar las superficies, el acento y los controles del tema activo.
#### Scenario: Descarga en curso
- **WHEN** el actualizador informa el progreso de una descarga
- **THEN** la notificación muestra una sola barra accesible con el porcentaje, separado del título y la versión
- **AND** el control para cerrar la notificación tiene un nombre accesible y mantiene el comportamiento de cierre existente
#### Scenario: Animación durante la descarga
- **WHEN** se recibe un nuevo porcentaje con el movimiento habilitado
- **THEN** el relleno y la cifra interpolan juntos hasta el porcentaje recibido y el brillo recorre solo el tramo cargado
- **AND** el valor accesible refleja de inmediato el porcentaje recibido
#### Scenario: Descarga con movimiento reducido
- **WHEN** el sistema solicita movimiento reducido antes o durante una descarga
- **THEN** la barra y la cifra muestran el porcentaje recibido inmediatamente, sin el brillo en movimiento
#### Scenario: Cambio de fase
- **WHEN** hay una actualización disponible, lista para instalar o con error
- **THEN** la notificación muestra el estado y sus acciones correspondientes sin la barra de descarga
