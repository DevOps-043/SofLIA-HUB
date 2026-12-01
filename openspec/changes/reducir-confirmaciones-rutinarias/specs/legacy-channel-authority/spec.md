## ADDED Requirements

### Requirement: Revisión proporcional del dispositivo
El sistema SHALL autorizar el origen, la sesión, la organización y el rol antes de operar sobre el dispositivo y solicitar revisión nativa para ampliaciones de acceso y cambios críticos.

#### Scenario: Operación rutinaria autorizada
- **WHEN** un administrador inicia la vinculación de WhatsApp, guarda su personalización, revoca permisos sin ampliar acceso o prueba la conexión de Telegram
- **THEN** la operación procede sin un diálogo adicional del Hub

#### Scenario: Edición de permisos en Ajustes
- **WHEN** un administrador cambia varios permisos de un número y los guarda juntos
- **THEN** Ajustes envía una mutación y main pide como máximo una revisión para esa mutación

#### Scenario: Cambio crítico o ampliación de acceso
- **WHEN** la operación concede permisos, altera el número maestro o amplía el alcance de mensajes entrantes
- **THEN** main pide revisión y rechaza la mutación si se cancela o cambia el contexto o configuración revisados
