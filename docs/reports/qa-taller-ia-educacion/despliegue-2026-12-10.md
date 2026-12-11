# Estado operativo del QA del taller

10 de diciembre de 2026. Después de subir las ramas QA, el usuario autorizó
integrar Hub en main y desplegar Academy y Architect con sus migraciones.
La evidencia local anterior conserva su fecha y alcance; este corte añade los
resultados de integración y producción sin convertirlos en un piloto aprobado.

| Repositorio | Código integrado | Estado comprobado |
|---|---|---|
| Hub | `d67174d37a6d0a12c183a41aea846650af66d527` | En main remoto. Sin publicar instalador; commit con skip ci y skip netlify para evitar el workflow de release. |
| Architect | `e09fb2b19c4441c016d3e4b190eed8e6517d53df` | Netlify ready y publicado: `6b1b096334a2f708c128d8af`, 14:21:08 CDMX. Login HTTP 200. La evidencia posterior es documental. |
| Academy | `efe778b69e1806aca4118217c8215f0172ed4471` | Netlify ready y publicado: `6b1b0ae16819eacaf4f4e5b6`, 14:30:26 CDMX. |

Las cuatro migraciones de Academy y la de Architect se aplicaron antes del
código, en las instancias correctas, en transacciones con límites de bloqueo y
sentencia. El registro de Supabase conserva las versiones y el SQL exacto.
Academy verificó conservación de las sesiones y RLS de las nuevas tablas;
ambas instancias verificaron que anon no puede invocar las nuevas operaciones
y service_role sí. No se reprogramaron sesiones ni se reservaron reintentos reales.

## Integración y regresión

Hub conservó las incorporaciones de main y recalculó el inventario documental;
tipos, lint de 16 archivos y 58/58 regresiones aprobados. La compuerta completa
pasó 71 pruebas de tooling y se detuvo por Python 3.12 faltante; no acredita
cobertura global. [Detalle](../../../openspec/changes/qa-session-administration/reports/integracion-main.md).

Academy concilió nueve archivos: capacidades de salas/tutor y títulos históricos
de main más el estado académico y la reserva previa de QA. Pasó 424/424 casos;
tras corregir la recuperación de un título reservado, 40/40 dirigidos. Lint de
50 fuentes comparadas: cero incidencias nuevas con el workaround documentado del
preset inválido. Comparación limpia de tipos: los mismos diez diagnósticos en main
y en la integración; no se declara comprobación global aprobada.

Architect repitió y aprobó verify:pr completo. Su migración reemplazó funciones
sin modificar materiales históricos; al comprobarla no había lecciones generando.

## Prueba del webhook de Zoom Video SDK en producción

El 10 de diciembre de 2026 se abrió desde Soflia Hub la sesión «QA webhook
corregido · 23:11» en un curso de QA sin alumnos. El registro de producción
conservó las dos marcas de tiempo de Zoom para la misma sesión, en hora de
Ciudad de México (UTC−06:00).

| Evento | Hora CDMX | Resultado en Academy |
|---|---:|---|
| `session.started` | 23:09:31 | La sesión pasó a **En vivo**. |
| `session.ended` | 23:10:17 | Tras usar **Salir del aula** en Hub, Academy mostró **Finalizada** y la base registró el estado `ended`. |

La corrección permite identificar el aula por su nombre exacto y su cuenta
autorizada cuando un evento firmado omite `session_key`. El secreto del webhook
quedó configurado en Functions de producción y la suscripción de Zoom incluye
los eventos de inicio y fin. [Ficha de la sesión en Academy](https://soflia.ai/soflia/instructor/in-live/738a3e02-6f32-44bd-a0b7-538d29a850ad) · [PR 31 de Academy](https://github.com/DevOps-043/SofLIA-Academy/pull/31).

## Pendientes que conserva la matriz

- Siguen pendientes el piloto autenticado con el nuevo instructor, la preparación
  visible, la privacidad y el aislamiento con cuentas QA.
- La revisión adversarial independiente y los demás P1 del plan continúan abiertos.

Recuperación: conservar auditoría y reservas. Antes de volver a un programador
antiguo, pausar programación y conciliar solicitudes pendientes o inciertas;
no limpiar registros para eludir la idempotencia. Revertir la aplicación de
Architect no restaura aprobaciones que una corrección haya retirado.
