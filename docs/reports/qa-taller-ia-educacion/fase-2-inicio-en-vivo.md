# Segunda fase de resolución · inicio en vivo Hub–Academy

Estado: corrección local implementada y cubierta con datos sintéticos. Producción sin modificar. Fecha: 10 de diciembre de 2026, CDMX.

## Diagnóstico

El código de Hub mostraba «Sesión conectada» por el evento del SDK. Academy no
consumía los eventos session.started/session.ended de Video SDK: su webhook solo
manejaba Meeting/Webinar. Se añadió el consumidor firmado específico y el estado
académico negociado. La configuración real del proveedor no se inspeccionó ni se cambió.

## Cobertura de la matriz

| ID | Caso original | Resultado local y evidencia | Pendiente |
|---|---|---|---|
| QA-F2-01 | Hub conectado y Academy sin iniciar | Evento HMAC sintético registra live; ficha real ofrece En vivo y Finalizar; snapshot autorizado del mismo ID confirma live. | Verificación audiovisual real con webhook configurado. |
| QA-F2-02 | Confirmación tardía | Hub muestra Video conectado/confirmación pendiente; actualizar o invalidación recupera live. Un token o error de grabación no marca inicio. | Latencia real de entrega/reintento del proveedor. |
| QA-F2-03 | Falla de conexión y reintento | Fallo no muestra éxito; autorizar tras cierre se descarta; estados de video, grabación y chat se mantienen separados. | Cortes reales de red y reconexión del proveedor. |
| QA-F2-04 | Cierre de aula | Fin firmado de instancia vigente o Finalizar cierra el mismo ID; respuesta tardía no reabre; se desmontan estudio/medios. Cierre concurrente reconciliado. | Cierre real con anfitrión y participante. |
| QA-F2-05 | Aislamiento y autenticidad | Firma ausente/alterada/vencida, cuenta/aula/proveedor ajenos, organización inactiva y clientes públicos son rechazados. | Prueba completa con Empresa Demo y participante QA. |
| QA-F2-06 | Conservación | Mismo ID, binding de plantilla, preparación y credenciales antes/después; agenda/estado leen Academy. | Revisión de la misma sesión QA real tras despliegue autorizado. |
| QA-F2-07 | Reintentos/orden | Duplicados idempotentes; fin antes de inicio no reabre; fin antiguo no cierra instancia más reciente; estados terminales conservados. | Contención con conexiones PostgreSQL independientes. |

Academy: 340/340 regresiones ampliadas aprobadas. Hub: 66/66 en la pasada
consolidada, más verificación final de componentes afectados. Comandos, riesgos,
capturas y límites están en el reporte de OpenSpec enlazado abajo.

## Estado de entrega y bloqueos

Implementación en los worktrees de `codex/qa-session-administration`; cambios de
la fase anterior preservados. No se hicieron commits, push, PR ni despliegues.
Se requiere aplicar la migración y configurar el secreto/suscripción Video SDK
con autorización operativa aparte. Mientras falte confirmación, Hub informa
pendiente; no inventa un inicio desde el escritorio.

La discrepancia queda corregida a nivel de código y regresión local; el caso de
producción sigue pendiente de una pasada real autorizada. Continúan pendientes
grabación/chat reales, participantes, aislamiento, SSO/deep link y los bloqueos de
Architect ya registrados. Las compuertas globales de tipos de Academy conservan
deuda previa y Hub requiere Python 3.12 para completar verify:pr.

[Verificación y evidencia de fase 2](../../../openspec/changes/qa-session-administration/reports/fase2-verification.md).
