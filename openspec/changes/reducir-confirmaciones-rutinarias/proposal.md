## Why

Ajustes pide confirmación nativa para el emparejamiento de WhatsApp y cada
edición del dispositivo. La comprobación de identidad y rol puede ejecutarse
en cada llamada sin interrumpir al administrador para operaciones rutinarias.

## What Changes

- El inicio de vinculación de WhatsApp abre el flujo de QR directamente.
- Ajustes guarda los permisos juntos por número. Main compara la configuración
  vigente y confirma las ampliaciones de acceso, con nombres de permisos legibles.
- La personalización, las restricciones que sólo reducen acceso y la prueba
  de conexión a Telegram se ejecutan con la sesión y el rol vigentes.
- Se verifica que guardar una skill personal o pasiva desde su editor sigue
  siendo una operación directa. La ejecución de herramientas sigue su propia política.

## Capabilities

### Modified Capabilities

- `legacy-channel-authority`: revisión proporcional en las rutas del dispositivo.
- `communication-hub-authority`: mismo inicio de conexión de WhatsApp desde channels.

## Impact

Main, Ajustes y pruebas. Se reutilizan los contratos IPC tipados. La revisión de
mensajes, políticas organizacionales, desconexiones, credenciales y efectos
críticos de herramientas conserva sus flujos.
