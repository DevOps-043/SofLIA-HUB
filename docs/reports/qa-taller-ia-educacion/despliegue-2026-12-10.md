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

## Pendientes que conserva la matriz

- Falta `ZOOM_VIDEO_WEBHOOK_SECRET_TOKEN` en los metadatos de producción de
  Netlify. El P0 de confirmación audiovisual requiere registrar la suscripción
  session.started/session.ended de la app Video SDK hacia
  `https://soflia.ai/api/internal/jobs/zoom-video` y guardar su secreto en Functions.
  Sin ello el endpoint devuelve 503; no se simula live ni se usa una clave de Meetings.
- El piloto autenticado del nuevo instructor, la confirmación audiovisual real,
  la preparación visible, la privacidad y el aislamiento con cuentas QA siguen
  pendientes. Un build ready no acredita esos casos.
- La revisión adversarial independiente y los demás P1 del plan continúan abiertos.

Recuperación: conservar auditoría y reservas. Antes de volver a un programador
antiguo, pausar programación y conciliar solicitudes pendientes o inciertas;
no limpiar registros para eludir la idempotencia. Revertir la aplicación de
Architect no restaura aprobaciones que una corrección haya retirado.
