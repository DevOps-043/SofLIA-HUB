# Notificación flotante de descarga

Estado: implementada y verificada en Electron el 7 de diciembre de 2026.

La [notificación global](../../../../src/components/update-notification/UpdateNotification.tsx)
aplica la tarjeta, los botones y los iconos del Hub. Presenta el avance una
sola vez y adapta el ancho al espacio disponible. El porcentaje utiliza el
mismo valor en el texto, la barra y su atributo accesible. El ancho animado
respeta la preferencia de movimiento reducido.

- `npm run test:renderer -- src/__tests__/components/updater-hooks.test.tsx`
  aprobó 11 pruebas. La prueba de la notificación recorre disponibilidad,
  novedades, descarga, instalación disponible y cierre. Las pruebas del hook
  cubren errores de descarga, instalación y reintento.
- `npm run typecheck`, `npm run harness:validate`, `npm run lint:changed` y
  `npm run docs:check` aprobaron. OpenSpec validó `refine-settings-updates` en
  modo estricto.
- Se montó el componente real con los estilos del renderer en una ventana
  Electron aislada. Se simularon eventos del actualizador para verificar los
  temas claro y oscuro al 63 %, el tamaño a 280 px, el botón de cierre con Enter,
  las novedades, la fase lista, el error recuperable y el movimiento reducido.
- `npm run verify:pr` aprobó las etapas previas a la cobertura. La suite
  general se detuvo tras dos fallos del navegador integrado. El caso de
  500 pestañas aprobó al ejecutarse por separado. La prueba de permisos
  de extensiones volvió a fallar en aislamiento al buscar la etiqueta
  `storage`. Los archivos del navegador coinciden con la revisión inicial.

## Animación de carga del 8 de diciembre de 2026

La [barra](../../../../src/components/update-notification/ProgressBar.tsx)
usa Framer Motion para animar el ancho y la cifra desde un mismo valor visual.
El valor accesible se actualiza con cada evento del actualizador. El brillo
recorre el relleno durante la descarga y se apaga al 100 % o al activar
movimiento reducido.

- La prueba focalizada del actualizador aprobó 11 casos. La prueba de la
  notificación comprueba el valor accesible de inmediato y espera a que la
  cifra animada alcance el porcentaje recibido.
- Una ventana aislada de Electron con eventos simulados comprobó ambos temas,
  un valor intermedio sincronizado, el recorrido del brillo, el cambio en vivo
  a movimiento reducido y su restauración, el 100 % y la fase lista.
- `npm run verify:pr` completó todas las etapas. Vitest aprobó 7885 pruebas
  y omitió 5. El verificador confirmó los cuatro mínimos de cobertura.
