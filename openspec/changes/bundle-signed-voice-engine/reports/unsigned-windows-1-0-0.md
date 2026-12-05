# Verificación de la excepción Windows 1.0.0

El usuario autorizó la publicación sin firma de Windows 1.0.0 y el uso del
motor incluido tras comprobar su huella. El despacho manual limita la excepción
a esa versión. La recuperación de un motor firmado conserva Authenticode.

- Pasaron 86 pruebas de Electron en cuatro suites y seis contratos del workflow.
  Se probó fuera de la versión autorizada, con el modo de QA activo y con
  archivos de voz modificados o agregados.
- Pasaron el chequeo de tipos, el lint incremental, la integridad de CI,
  OpenSpec estricto, el arnés y la documentación.
- El hook de empaquetado comprobó SHA-256, Python y ambos sidecars sobre el
  paquete Windows aislado de QA previamente generado. La huella calculada desde
  el checkout del empaquetador coincidió con la de sus recursos finales.

La huella detecta cambios en los recursos respecto a la metadata de la
aplicación instalada. La confianza en la identidad del editor requiere un
instalador firmado. La comprobación local del hook no instaló el paquete.
