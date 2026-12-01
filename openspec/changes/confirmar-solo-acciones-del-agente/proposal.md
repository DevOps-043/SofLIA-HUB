## Why

Los controles de SofLIA a veces piden otra decisión después de que la persona
ya eligió una acción. El chat dispone de un modo por cuenta y equipo para
delegar acciones al agente con o sin revisión adicional.

## What Changes

- Ejecutar los controles manuales rutinarios con sus validaciones y selectores.
  Cuando main revisa una operación de Project Hub, el formulario usa esa
  revisión para recabar la decisión.
- Aplicar el modo «Aprobar por mí» a las acciones locales delegables y conservar
  la revisión propia de las operaciones sensibles de cada dominio.
- Consultar Acceso completo desde main y conservar el aislamiento de origen,
  la revocación, los permisos de cada proveedor y las restricciones de herramientas.

## Capabilities

### New Capabilities

- `manual-and-agent-approval-policy`: revisión según el origen de la acción y el modo del chat.

## Impact

Ajustes, Project Hub, navegador y herramientas del chat. Se reutilizan los
contratos de sesión existentes y los selectores necesarios.
