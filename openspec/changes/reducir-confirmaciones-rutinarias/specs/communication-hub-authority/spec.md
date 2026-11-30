## ADDED Requirements

### Requirement: Inicio de vinculación sin diálogo redundante
El sistema SHALL aplicar el mismo inicio de vinculación de WhatsApp tanto en channels como en la ruta del dispositivo.

#### Scenario: Conexión por channels
- **WHEN** un administrador autorizado inicia la vinculación de WhatsApp con channels
- **THEN** se inicia el flujo del proveedor sin pedir otra aprobación del Hub
