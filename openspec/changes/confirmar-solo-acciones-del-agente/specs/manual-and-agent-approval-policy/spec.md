## ADDED Requirements

### Requirement: Acción manual explícita
Un control manual con una acción definida SHALL aplicar su operación después de validar sesión, alcance y entrada, usando su propio botón o selector para expresar la decisión.

#### Scenario: Guardado desde Ajustes
- **WHEN** una persona autorizada guarda una configuración o ejecuta un control manual
- **THEN** el sistema completa la operación con sus guardas de dominio sin presentar otra confirmación

### Requirement: Acción del agente según modo vigente
El sistema SHALL consultar el modo vigente del chat y solicitar revisión para una acción del agente sujeta a aprobación cuando está activo «Aprobar por mí».

#### Scenario: Aprobar por mí activo
- **WHEN** el agente solicita iniciar una acción que requiere autorización
- **THEN** el sistema espera la decisión de la persona y cancela si cambia la sesión o se revoca el contexto

#### Scenario: Acceso completo activo
- **WHEN** el agente prepara una acción compatible con Acceso completo
- **THEN** procede si mantiene los permisos y guardas de la herramienta, sin una confirmación adicional
