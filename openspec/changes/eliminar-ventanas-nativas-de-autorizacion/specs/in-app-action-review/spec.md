## ADDED Requirements

### Requirement: Revisión en la ventana existente
El Hub SHALL presentar decisiones propias del producto dentro de la ventana de SofLIA y mantener la aprobación explícita exigida por el dominio.

#### Scenario: Cambio de protección documental
- **WHEN** el usuario desactiva la redacción en Ajustes
- **THEN** la revisión aparece dentro de la ventana de SofLIA y la protección sigue activa hasta la decisión afirmativa

#### Scenario: Revisión de una operación crítica
- **WHEN** se pide revisar un efecto en main
- **THEN** una vista aislada, sin scripts ni IPC expuesto, ofrece sus opciones y sólo acepta la decisión de su propia solicitud

#### Scenario: Cancelación o cambio de contexto
- **WHEN** se cierra u oculta la ventana, se revoca el contexto, vence la solicitud o falla la vista
- **THEN** la decisión es cancelar y la operación conserva sus guardas vigentes
