## Why

Los controles de SofLIA a veces piden otra decisión después de que la persona
ya eligió una acción. El chat dispone de un modo por cuenta y equipo para
delegar acciones al agente con o sin revisión adicional.

## What Changes

- Ejecutar directamente los controles manuales con sus validaciones y
  selectores de destino. La etiqueta del control describe su efecto.
- Reservar las confirmaciones automatizadas para acciones del agente que
  requieren revisión y cuya sesión todavía usa «Aprobar por mí».
- Consultar Acceso completo desde main y conservar el aislamiento de origen,
  la revocación, los permisos de cada proveedor y las restricciones de herramientas.

## Capabilities

### New Capabilities

- `manual-and-agent-approval-policy`: revisión según el origen de la acción y el modo del chat.

## Impact

Ajustes, Project Hub, navegador y herramientas del chat. Se reutilizan los
contratos de sesión existentes y los selectores necesarios.
