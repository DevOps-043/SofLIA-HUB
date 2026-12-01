## ADDED Requirements

### Requirement: Persistencia del comando de una skill personal

El catálogo personal SHALL guardar el comando de invocación en Lia con unicidad por propietario y mantener el guardado directo desde el formulario.

#### Scenario: Crear y editar una skill desde Ajustes

- **WHEN** una persona con sesión válida crea una skill y guarda una edición desde Ajustes
- **THEN** al volver a abrir el catálogo aparece su skill con el comando y los cambios guardados, sin cuadro de confirmación adicional

#### Scenario: Comando del mismo nombre en cuentas distintas

- **WHEN** dos propietarios guardan el mismo comando
- **THEN** cada persona puede usarlo en su catálogo y un segundo registro con el mismo comando en su propia cuenta se rechaza
