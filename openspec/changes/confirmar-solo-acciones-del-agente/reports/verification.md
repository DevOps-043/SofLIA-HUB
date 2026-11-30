# Verificación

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
