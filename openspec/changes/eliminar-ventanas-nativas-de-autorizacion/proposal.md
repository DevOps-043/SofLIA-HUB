## Why

Los cuadros nativos interrumpen Ajustes y otras áreas del Hub, incluso si la
operación ya se inició desde un control visible. El usuario necesita completar
las acciones dentro de la misma ventana de SofLIA.

## What Changes

- Llevar las decisiones críticas de main a una franja de revisión aislada en
  la ventana que contiene el flujo. Reutilizar esta superficie en todo el Hub.
- Mostrar la revisión del chat, la baja de miembros y el nombre de proyecto en
  el contenido de sus respectivas pantallas.
- Mantener guardas, consentimiento explícito y cancelación en el dueño de cada
  operación. Los selectores del sistema y el consentimiento de proveedores
  siguen a cargo de la plataforma que los abre.

## Capabilities

### New Capabilities

- `in-app-action-review`: decisiones y avisos en la ventana existente.

### Modified Capabilities

- `action-confirmation-dialog`: revisión del chat en el flujo del compositor.

## Impact

Electron main, ajustes, navegador, chat y pruebas. La nueva franja es contenido
controlado por main y carece de preload, scripts y acceso a herramientas.
