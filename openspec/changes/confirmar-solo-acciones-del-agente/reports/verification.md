# Verificación

## Integración de x3 y xd 2

Se combinaron `0513631f` y `785643a9` conservando la revisión en main
para efectos sensibles y los cambios de navegación, descargas y skills.
La revisión de la integración comprobó los contratos de IPC, los controles
de sesión durante una decisión y el rechazo de gestos sobre elementos
cubiertos o modificados.

- `npm run typecheck` y `npm run lint:changed` aprobaron.
- `npm run verify:pr` llegó a la suite con cobertura. Vitest registró
  7809 pruebas aprobadas, 5 omitidas y un fallo en Project Hub. Esa prueba
  consultaba la vista previa local tras ver el error de Drive, aunque las
  fuentes cargan por separado. Se ajustó la prueba para esperar la vista
  previa y se verificó el archivo completo con 17 pruebas aprobadas. La
  ejecución global corresponde al estado anterior al ajuste de la prueba.
- Las 478 pruebas dirigidas de 11 archivos aprobaron. Incluyeron WhatsApp,
  canales, revisión en Electron, cierre de aplicación, navegador, skills,
  Project Hub y continuidad del chat.
- En Electron aprobaron las fases aisladas de percepción (9 comprobaciones),
  bóveda (11) y recuperación de políticas (32), con perfiles temporales.
  La prueba de percepción verificó el clic en un marco y una descarga local.
  En la corrida completa se registraron errores intermitentes `EPERM` de
  Windows al reemplazar archivos temporales de las pruebas de recuperación.
- La migración del comando de skills se incorporó al historial de Git.
  Su ejecución en Lia queda fuera del merge.

## Evidencia histórica de xd 2

Los resultados siguientes corresponden a la rama antes de integrarse con x3.
La política resultante conserva las revisiones de efectos sensibles descritas
en el diseño de este cambio.

| Caso | Evidencia |
| --- | --- |
| Cambio manual en comunicaciones, privacidad y Project Hub | Contratos main y preload con sesión válida, entradas inválidas y emisor ajeno. Las pruebas comprueban que el guardado no abre una revisión. |
| Selección de archivo y cancelación | Pruebas de importación y exportación del navegador, subida y descarga de Project Hub. Mantienen las rutas en main y descartan selecciones obsoletas. |
| Agente en modo «Aprobar por mí» | Las pruebas de Computer Use y Gmail comprueban la revisión y que cancelar impide el efecto. |
| Agente en modo «Acceso completo» | Las pruebas de Computer Use y Gmail comprueban que el agente procede sin otro cuadro y que quitar el permiso limita las siguientes operaciones. |
| Sugerencia de credencial | El navegador publica el sitio y la opción de guardado en su barra. Las pruebas verifican el descarte si cambia la página, la pestaña o el control del agente. |

En Electron se probaron Project Hub (9 comprobaciones), privacidad de
documentos (10), voz (11), detección de autoguardado (11) y la revisión del
chat (10), con perfiles temporales y datos ficticios. Las ejecuciones dirigidas
pasaron 415 pruebas de agentes, IPC, calendario, correo, navegador, nodos remotos
y salas, más 143 de WhatsApp, skills, organización y privacidad.

Se revisaron cambios de sesión y navegación a mitad de operación, revocación
de Acceso completo, validación de destino y filtrado de credenciales. La
verificación no usó cuentas externas, micrófonos ni documentos reales.

La prueba nativa completa del navegador pasó 139 comprobaciones en 12 fases,
incluidas la recuperación de bóveda y políticas, la detección de autoguardado
y la interacción en vistas nativas. El entorno de prueba transpila el módulo
real de embeddings y bloquea la apertura de sesiones de red.

La compilación de la aplicación pasó con `npm run build:app`.
La compuerta `npm run verify:pr` terminó con 7,768 pruebas aprobadas y 5
omitidas por la configuración de la suite.
