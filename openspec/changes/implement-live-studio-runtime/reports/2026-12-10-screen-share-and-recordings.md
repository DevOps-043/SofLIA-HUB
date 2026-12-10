# Pantalla compartida y grabaciones del Estudio

Verificación del 10 de diciembre de 2026 en `codex/fix-studio-screen-share`.

## Selector y vista combinada

El selector esperaba las miniaturas nativas y las capturas de las pestañas para
publicar el inventario. Ahora lista las fuentes sin tomar imágenes y completa
las miniaturas en segundo plano. La selección revalida la fuente y la respuesta
de imágenes solo se aplica al inventario que la solicitó.

La galería del instructor ocupaba el área completa al compartir localmente.
En Video SDK, el monitor reproduce la misma pista de captura que recibe el
proveedor. En vista combinada la cámara se coloca en una esquina. Pantalla y
Cámara solo cambian el monitor. La escena conserva su miniatura identificada
como tal antes y después de compartir.

## Pruebas

- Pasaron 66 pruebas dirigidas en cinco archivos. Cubren selección con miniaturas
  pendientes, invalidación al actualizar, autorización del selector, áreas del
  monitor, detención, rechazo del proveedor y cierre nativo de la pista.
- `node scripts/quality/smoke-display-media-picker.mjs` pasó en Electron. Capturó
  pantalla, ventana y pestaña, comprobó cancelación y reutilizó la fuente ligada.
  Con el adaptador de producción y un proveedor local de prueba, la ventana
  capturada mostró sucesivamente rojo, verde y azul en la misma pista. También se
  comprobaron los tres modos y la liberación de la pista al detenerla.
- `node scripts/quality/smoke-studio-program.mjs` pasó. Confirmó continuidad de
  salida, cambios de imagen, superposición de cámara, audio y aislamiento.
- `npm run zoom:build:prepared` y `node scripts/quality/smoke-zoom-runtime.mjs`
  pasaron. Se verificaron la compilación y la carga del origen aislado y sus assets.
- `npm run verify:pr` pasó con 7.892 pruebas aprobadas y cinco omitidas. La
  cobertura de líneas fue del 64,90 % en 2.781 fuentes de producción.

La revisión intentó usar un ID ajeno al inventario, confirmar mientras se
capturaban miniaturas, aplicar una respuesta antigua después de actualizar y
mantener el monitor activo tras cerrar o rechazar la captura. La transmisión
hacia un alumno en una llamada Zoom real queda pendiente.

## Grabaciones de Learning

Pasaron 46 pruebas en ocho archivos de Learning sobre ingestión, transferencia,
trabajos, acceso y recuperación. En producción, las consultas de solo lectura
confirmaron que la grabación de la sesión «Prueba Video SDK · SofLIA · 10
noviembre» estaba lista, con su trabajo completado. El objeto privado tenía
1.510.043 bytes, iguales al tamaño esperado y
al tamaño registrado, con una duración registrada de 104,48 segundos y SHA-256
guardado. La cobertura de la sesión figura como desconocida y su publicación
sigue desactivada.

El [importador de producción](https://github.com/DevOps-043/SofLIA-Academy/actions/runs/48525502402)
completó la reconciliación a las 04:30, hora de Ciudad de México, con cero
grabaciones nuevas. Video SDK se reconcilia por REST después de que Zoom procesa
la grabación. [Grabaciones en la nube de Zoom Video SDK](https://developers.zoom.us/docs/video-sdk/web/recording/).
La hora programada de fin de «Diseño y prueba de una actividad de
aula con IA» era las 10:13, hora de Ciudad de México. A las 10:26 Learning
todavía mostraba la sesión como programada y carecía de un registro de grabación.
