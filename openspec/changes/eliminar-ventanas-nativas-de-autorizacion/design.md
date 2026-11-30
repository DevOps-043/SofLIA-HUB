## Decisiones

- Reutilizar una vista aislada de Electron en la parte inferior de la ventana.
  Main compone texto escapado y enlaces irrepetibles. La vista usa sandbox,
  CSP, JavaScript deshabilitado y una sesión sin persistencia. Carece de preload
  y aparta su navegación de páginas y acciones runtime.
- Conservar las alternativas y la cancelación de cada operación. Una segunda
  revisión en la misma ventana se cancela. Cerrar, minimizar, navegar o cambiar
  de sesión invalida la solicitud conforme al contexto que la originó.
- Si ya no queda una ventana visible durante un cierre fallido, la opción
  segura cancela el cierre y su coordinador puede recuperar la aplicación.
- Mantener la revisión del chat del lado de su dueño, junto al compositor.
  Los formularios de organización y reuniones muestran sus estados en línea.

## Reversión

Revertir la migración de presentación junto con sus llamadores. Las guardas,
las preferencias y los formatos de persistencia conservan sus contratos.
