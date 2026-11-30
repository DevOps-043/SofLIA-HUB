## ADDED Requirements

### Requirement: Revisión proporcional del dispositivo
El sistema SHALL autorizar el origen, la sesión, la organización y el rol antes de aplicar desde su control una operación manual del dispositivo.

#### Scenario: Operación rutinaria autorizada
- **WHEN** un administrador inicia la vinculación de WhatsApp, guarda su personalización o prueba la conexión de Telegram
- **THEN** la operación procede sin un diálogo adicional del Hub

#### Scenario: Edición de permisos en Ajustes
- **WHEN** un administrador habilita o retira permisos de herramientas de un número y pulsa «Guardar permisos»
- **THEN** Ajustes envía una mutación y main valida y guarda directamente

#### Scenario: Cambio crítico de identidad o alcance del canal
- **WHEN** un administrador autorizado cambia el número maestro o amplía el alcance de mensajes entrantes desde Ajustes
- **THEN** main valida y aplica la configuración solicitada y rechaza la operación si el contexto dejó de ser válido
