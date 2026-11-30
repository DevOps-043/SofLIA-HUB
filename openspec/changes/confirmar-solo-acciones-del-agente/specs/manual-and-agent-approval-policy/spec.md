## ADDED Requirements

### Requirement: Acción manual explícita
Un control manual rutinario SHALL aplicar su operación después de validar sesión, alcance y entrada, usando su propio botón o selector para expresar la decisión.

#### Scenario: Guardado desde Ajustes
- **WHEN** una persona autorizada guarda una configuración rutinaria o ejecuta un control manual de bajo riesgo
- **THEN** el sistema completa la operación con sus guardas de dominio sin presentar otra confirmación

#### Scenario: Operación sensible de dominio
- **WHEN** la acción amplía el acceso de WhatsApp o requiere revisión según los controles de correo, calendario, Project Hub, credenciales, sincronización o nodos remotos
- **THEN** main solicita la decisión con la sesión y el destino vigentes

### Requirement: Acción del agente según modo vigente
El sistema SHALL consultar el modo vigente del chat para las acciones locales compatibles con «Acceso completo» y revisar las acciones locales sujetas a aprobación cuando está activo «Aprobar por mí».

#### Scenario: Aprobar por mí activo
- **WHEN** el agente solicita iniciar una acción que requiere autorización
- **THEN** el sistema espera la decisión de la persona y cancela si cambia la sesión o se revoca el contexto

#### Scenario: Acceso completo activo
- **WHEN** el agente prepara una acción compatible con Acceso completo
- **THEN** procede si mantiene los permisos y guardas de la herramienta, sin una confirmación adicional
