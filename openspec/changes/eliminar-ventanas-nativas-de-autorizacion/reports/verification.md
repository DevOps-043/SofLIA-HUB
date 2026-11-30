# Verificación de revisión dentro de SofLIA

- `npm run verify:pr` completó la compuerta. La suite registró 7 802 pruebas
  aprobadas y 5 omitidas. La cobertura de líneas fue 64,53 % en 2 769 fuentes.

- Las 1 328 pruebas dirigidas de 40 archivos aprobaron. Cubren la decisión
  aislada, concurrencia, ventanas y roles, cambios de sesión, cancelación y
  persistencia de los flujos migrados.
- `npm run python-tools:smoke:native` aprobó 11 comprobaciones. Usó Electron
  real y un perfil temporal. En el cambio de privacidad, la franja se adjuntó
  a la misma ventana. El arnés rechaza cualquier llamada al cuadro nativo.
- Los smokes de voz y Project Hub aprobaron 12 y 10 comprobaciones,
  respectivamente, con servicios y decisiones simulados.
- El smoke del chat aprobó 10 comprobaciones en Electron. Cubrió foco,
  accesibilidad de los controles externos, cancelación, sustitución de una
  solicitud y lectura en ambos temas con zoom al 200 %.
- El navegador aprobó 9 comprobaciones de passkeys con un autenticador virtual
  y 8 del ciclo de cierre y recuperación.
- El inventario de producción quedó sin llamadas a `showMessageBox`,
  `showMessageBoxSync`, `showErrorBox` ni a `window.alert`,
  `window.confirm` o `window.prompt`.

La prueba de documentos usó un lector simulado y un PDF ficticio. Las
pruebas de voz, Project Hub y comunicaciones usaron datos y cuentas ficticias.
