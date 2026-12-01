## Why

El chat abre confirmaciones del sistema para acciones locales. La navegación por herramientas exige que el navegador ya esté visible, lo que deriva una apertura ordinaria a un segundo bucle visual. La portada puede competir con la navegación inicial y el chat carece de evidencia del gestor de descargas.

## What Changes

- Incorporar un selector de permisos de computadora en el menú `+` y revisar acciones en una vista propia de SofLIA.
- Abrir, navegar y observar el navegador integrado desde la herramienta determinista del chat.
- Devolver al chat el estado real de las descargas y usarlo para comprobar el resultado.
- Resolver los catálogos y selectores en la pestaña integrada. Reservar el agente de escritorio para fases externas solicitadas, con comprobación de la versión instalada cuando corresponda.

## Capabilities

### New Capabilities

- `chat-computer-use-harness`: Permisos locales del chat y arranque verificable del navegador.

### Modified Capabilities

## Impact

Main, preload, compositor del chat, herramientas de navegador y pruebas Electron. La ruta de WhatsApp conserva su política propia.
