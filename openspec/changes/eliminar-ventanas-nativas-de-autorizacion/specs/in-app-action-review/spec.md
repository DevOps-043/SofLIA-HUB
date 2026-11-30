## ADDED Requirements

### Requirement: Revisión en la ventana existente
El Hub SHALL presentar dentro de la ventana de SofLIA las revisiones requeridas por acciones del agente en modo «Aprobar por mí».

#### Scenario: Cambio de protección documental
- **WHEN** el usuario desactiva la redacción en Ajustes
- **THEN** la configuración se guarda desde el control de Ajustes tras validar el origen y la sesión

#### Scenario: Revisión de una operación crítica
- **WHEN** el agente pide ejecutar una acción que requiere aprobación en modo «Aprobar por mí»
- **THEN** una vista aislada, sin scripts ni IPC expuesto, ofrece sus opciones y sólo acepta la decisión de su propia solicitud

#### Scenario: Cancelación o cambio de contexto
- **WHEN** se cierra u oculta la ventana, se revoca el contexto, vence la solicitud o falla la vista
- **THEN** la decisión es cancelar y la operación conserva sus guardas vigentes
