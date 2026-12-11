# Fase 8 · recuperación, título y medios

Fecha: 11 dic 2026, CDMX. Estado: implementación y cobertura locales. La matriz
confirma que privacidad quedó completa localmente; los perfiles QA reales siguen
pendientes. Se continúa con el P2 sin recrear el trabajo ni la sesión histórica.

## Diagnóstico y cambios

Las pruebas reprodujeron Failed to fetch visible sin recuperación de lista/detalle
y una respuesta HTML que mostraba un error técnico del parser. El cliente ahora
da un mensaje comprensible; los botones revalidan solo GET y no emiten mutaciones.
No se determinó la causa de red del intento histórico de producción ni se inventó
una referencia de soporte ausente.

El servidor ya toma el título normal del aula desde la plantilla aprobada. La
interfaz no explicaba ese origen: ahora lo indica antes de programar. Se conserva
la excepción de título explícito para plantillas históricas demasiado largas.
No se cambió el contrato para renombrar una sesión ni el título del aula histórica.

El reproductor heredaba la activación al cambiar YouTube a Vimeo con el mismo ID
textual. La prueba falló antes del arreglo. Proveedor e identificador ahora
definen la fuente y su activación; cambiar proveedor también limpia carga/error.

## Casos derivados de la matriz

| ID | Caso original o regresión | Evidencia y resultado local |
|---|---|---|
| QA-F8-01 | Failed to fetch al consultar el taller | Lista/detalle reales en UI con red simulada: mensaje claro, botón propio, recuperación y cero mutaciones. |
| QA-F8-02 | Respuesta ilegible y recuperación | Cliente no publica HTML/parser; conserva error de dominio 403 y no repite POST automáticamente. |
| QA-F8-03 | Título solicitado frente al visible | UI explica plantilla aprobada y excepción >160; servidor conserva el título aprobado aunque el cliente envíe otra etiqueta. No se atribuye retroactivamente la causa del título histórico. |
| QA-F8-04 | MP4 interno | MP4 sintético generado localmente: reproductor real en Chromium, 2 s, siete eventos de progreso, finalización una vez. Ruta privada real probada con Auth/Storage simulados. Archivo del taller pendiente. |
| QA-F8-05 | YouTube y Vimeo | Pruebas de iframe/activación y cambio con ID igual; navegador intercepta ambos dominios con respuestas simuladas. No prueba reproducción en esos proveedores. Vimeo real sigue como caso independiente. |
| QA-F8-06 | IDs, reserva y preparación preservados | Contrato de recorrido valida correspondencia de IDs y rechaza referencias ajenas; regresiones de reserva, preparación y privacidad pasan. No se regeneró ni publicó Architect. |

Pasada consolidada: **52 pruebas en 11 archivos aprobadas**. Capturas de
recuperación y título, móvil sin desbordamiento y evidencia del reproductor:
[verificación técnica](../../../openspec/changes/qa-session-administration/reports/fase8-verification.md).

## Pendientes separados

Siguen pendientes la nueva generación/validación/publicación real de Architect,
sus cuatro asignaciones y la reproducción del MP4/YouTube del taller; Vimeo real
requiere caso QA independiente. La preservación real del plan generado con IDs
se mantiene en la evidencia histórica de INSTRUCTIONAL_PLAN v1.0.1, sin una nueva
generación en esta fase.

También siguen nueva plantilla aprobada/programación única/preparación automática,
migración 20261211120000 sin aplicar, apertura/login con instalación actualizada,
participante QA y Empresa Demo en perfiles separados y confirmación audiovisual
dependiente del webhook a cargo del compañero. Sin despliegue, SQL remoto,
publicación, commit ni push. Los P2 operativos no se marcan aprobados por los mocks.
