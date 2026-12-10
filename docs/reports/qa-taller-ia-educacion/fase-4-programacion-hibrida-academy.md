# Cuarta fase de resolución · programación híbrida guiada en Academy

Estado: implementada y verificada localmente, sin despliegue ni SQL remoto.
Fecha: 10 de diciembre de 2026, CDMX.

## Diagnóstico y comportamiento

In Live mostraba el curso híbrido en el formulario estándar y lo rechazaba solo
al enviar con «Selecciona una plantilla aprobada en Talleres híbridos». La ruta
específica de plantillas ya existía, pero faltaba guiar al instructor al destino
exacto. La unicidad del vínculo se comprobaba después de crear la configuración
del proveedor, dejando una carrera entre solicitudes diferentes.

Ahora, elegir el curso consulta su modalidad y programación autorizadas. Un curso
normal conserva su formulario; un híbrido muestra sus plantillas aprobadas y las
sesiones ya vinculadas. El enlace abre Talleres híbridos en la revisión y plantilla
correctas. Una sesión histórica mantiene el mismo ID; los permisos determinan si
se puede abrir o se necesita intervención administrativa. Una sesión terminal se
conserva y otra reunión requiere otra plantilla aprobada.

La reserva de una plantilla ocurre antes de copiar assets o contactar a Video SDK.
Es única por autoría/plantilla y conserva solicitud, actor, publicación y horario.
Al recargar se recupera la misma reserva. No se permite crear otra para eludir un
estado pendiente/incierto, una reserva ajena o una fecha vencida. El vínculo ya
existente se consulta antes de programar y no reimporta preparación.

## Cobertura de la matriz

| ID | Caso original o regresión necesaria | Resultado local | Evidencia que falta |
|---|---|---|---|
| QA-F4-01 | «Programar sesión» acepta híbrido y rechaza al enviar | Guía previa por curso; el híbrido no envía el formulario general. Enlace directo a revisión aprobada/ancla de plantilla. | Pasada con el taller real y su publicación vigente. |
| QA-F4-02 | Revisión 1 conduce a sesión existente | Vínculo histórico devuelve el mismo ID antes de reservar o invocar al proveedor. SQL conserva sesión, estado, credenciales y preparación, incluso con horario vencido/estado terminal. | Comprobar el ID histórico del taller real y abrirlo con su cuenta QA. |
| QA-F4-03 | Cuándo se requiere otra plantilla aprobada | Aprobación/activación pendientes y módulo deshabilitado explican siguiente paso. Una sesión finalizada/cancelada no se sustituye: se necesita otra plantilla aprobada para otra reunión. | Entrega nueva, aprobación y activación reales; siguen pendientes de fase 3/operación. |
| QA-F4-04 | Reintentos sin reuniones duplicadas | Reserva única anterior al proveedor; solicitudes diferentes no compiten por crear otra configuración. El requestId existente concilia confirmación o bloquea pending/uncertain sin efectos nuevos. | Contención con PostgreSQL independiente y proveedor real; PGlite serializa. |
| QA-F4-05 | Recargar tras respuesta perdida | Se recuperan requestId e instante completo; reintento mantiene segundos/fracciones y un vínculo confirmado sustituye el formulario. | Cortes de red reales en Next/PostgREST/Video SDK. |
| QA-F4-06 | Roles, asignación independiente y organización | Actor/tenant vienen del servidor. RPC deniega cuentas/tenant/membresía/habilitación ajenos. Instructor con sesión de otra cuenta recibe diagnóstico sin enlace de gestión; administrador tiene su acceso legítimo. No se inventa denegación si todavía no se conoce el acceso. | Cuentas reales de SofLIA y Empresa Demo; prueba integrada de aislamiento. |
| QA-F4-07 | Datos y estado cambiados | Otra revisión, actor, horario o requestId no reemplaza la reserva. Reservas ajenas/vencidas piden conciliación. Respuesta tardía de otro curso no habilita un flujo incorrecto. | Conciliación operativa autorizada de una reserva incierta; no se agregó limpieza destructiva. |
| QA-F4-08 | Usabilidad y recuperación | Componentes reales, transporte sintético: móvil 390 px, escritorio, consulta fallida con Actualizar estado, plantilla y sesión vinculada sin desbordamiento/errores de página. Traducciones ES/EN/PT coherentes. | Pasada completa con navegación, sesión y branding reales de Academy. |
| QA-F4-09 | Regresión de cursos normales y fases previas | 401/401 pruebas ampliadas aprobadas; 53/53 de siete archivos afectados tras la revisión final. Incluye programación estándar, importación, autorización y flujos de fases 1/2. | Tipos globales/compuerta integral conservan bloqueos previos documentados. |

## Verificación y límites

Las migraciones se ejecutaron dos veces en PostgreSQL efímero local. Los tests
usan datos sintéticos y proveedores simulados. No acreditan creación real de una
reunión ni entrega de preparación a Hub en producción.

Tipos con 4 GiB mantienen 10 diagnósticos de features y 228 de rutas, mismo
inventario por archivo/código y multiplicidad que la fase anterior, sin nuevos.
El comando habitual agotó su límite de 2 GiB. Lint focalizado: 15 archivos sin
incidencias, usando las reglas declaradas y el preset recomendado con su nombre
resuelto en una configuración temporal; el preset del proyecto está mal resuelto
y no se cambió. La compuerta `verify:pr` de Hub volvió a detenerse en la validación
del ejecutable Electron, cuya repetición aislada sí pasó (44.9.3). No se declara
aprobada la compuerta global ni se alcanzaron cobertura/Python en esa pasada.

Implementación en los worktrees `qa-session-administration` de Academy y Hub,
sin commits ni push. El checkout original de Academy, con cambios ajenos, se
preservó. La coordinación de programación pertenece a Academy; Hub solo recibe
documentación en esta fase.

- [OpenSpec y evidencia detallada](../../../openspec/changes/qa-session-administration/reports/fase4-verification.md).
- [Contrato de guía y reserva](../../../openspec/changes/qa-session-administration/specs/academy-hybrid-scheduling-guidance/spec.md).

## Pendientes

Un despliegue futuro requiere autorización separada: pausar/drenar programadores
antiguos, aplicar la migración aditiva y activar servidor/UI compatibles. Volver
a código antiguo sin conciliar reservas puede perder la coordinación; conservar
las reservas y mantener la programación deshabilitada durante esa recuperación.
Nada de ello se ejecutó aquí.

Siguen pendientes el taller real, la plantilla nueva desbloqueada desde Architect,
la preparación automática en Hub, los P1 de apertura/autenticación y privacidad
con participantes, y la pasada audiovisual real de los P0. No se modifican los
resultados históricos de producción ni se archiva el cambio sin revisión independiente.
