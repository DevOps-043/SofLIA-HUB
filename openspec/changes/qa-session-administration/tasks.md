## 1. Diagnóstico y contrato

- [x] 1.1 Leer plan/matriz e instrucciones, inspeccionar Academy primero y preservar worktrees previos.
- [x] 1.2 Inventariar operaciones existentes, elegibilidad confirmada y especificación.

## 2. Academy

- [x] 2.1 Migración reentrante: revisión, autorización bajo bloqueo, elegibilidad, edición y auditoría atómica.
- [x] 2.2 API y tipos: consulta de asignación/historial, edición administrativa, conflictos y mensajes por rol.
- [x] 2.3 UI administrativa accesible con confirmación, zona horaria y valores antes/después; acceso al catálogo organizacional.

## 3. Regresión local

- [x] 3.1 PostgreSQL sintético: permisos, estados, destino, integridad, auditoría y versiones concurrentes.
- [x] 3.2 Integración de API/UI, agenda Academy/Hub y acceso nuevo/anterior al estudio.
- [x] 3.3 Tipos, lint, suites y compuertas proporcionales; registrar fallos preexistentes.

## 4. Evidencia y cierre

- [x] 4.1 Actualizar documentación canónica y matriz con cobertura/evidencia/bloqueos.
- [x] 4.2 Revisión adversarial propia, correcciones y diff final.
- [ ] 4.4 Revisión adversarial independiente antes de archivar.
- [ ] 4.3 QA real autorizado de acceso audiovisual, estados e aislamiento de las fases 1 y 2.


## 5. Fase 2 · discrepancia del inicio en vivo

- [x] 5.1 Identificar la causa y definir confirmación auténtica, estados pendientes y compatibilidad.
- [x] 5.2 Migración transaccional idempotente de instancias y endpoint HMAC de Video SDK con aislamiento.
- [x] 5.3 Negociar session_status en Academy, main y renderer; invalidar por cambios de sesión.
- [x] 5.4 Mostrar confirmación pendiente/en vivo/cerrada y proteger la llamada ante respuestas tardías.
- [x] 5.5 Regresiones sintéticas: firmas, cuenta/aula, orden/duplicados, cierre, compatibilidad y UI.
- [x] 5.6 Verificar localmente, revisar adversarialmente y actualizar la matriz con evidencia y límites.

## 6. Fase 4 · P1 de programación híbrida

- [x] 6.1 Inspeccionar curso, plantillas, vínculos, autorización y efectos externos; especificar guía y reserva previa.
- [x] 6.2 Implementar diagnóstico por curso y enlaces directos desde In Live, con estados de carga/error y mensajes por rol.
- [x] 6.3 Reservar la plantilla antes de efectos externos; recuperar vínculo existente y conservar ID/preparación con reintentos coherentes.
- [x] 6.4 Cubrir SQL, API y UI con datos sintéticos, permisos, concurrencia y respuestas perdidas.
- [x] 6.5 Ejecutar verificaciones locales y revisión adversarial; registrar evidencia, baseline y límites.
- [x] 6.6 Actualizar documentación canónica, plan y matriz con casos cubiertos y pendientes, sin despliegue.

## 7. Integración y despliegue autorizados después de las fases locales

- [x] 7.1 Conciliar main de Hub y Academy preservando capacidades y verificar regresiones.
- [x] 7.2 Aplicar las cuatro migraciones de Academy y la de Architect en las instancias correctas; comprobar registro y permisos.
- [x] 7.3 Publicar Academy y Architect, verificar el commit publicado en Netlify y dejar Hub en main sin instalador.
- [x] 7.4 Actualizar matriz y evidencia operativa sin cerrar los casos reales pendientes.
- [x] 7.5 Configurar el webhook de Zoom Video SDK en Functions y verificar en producción los estados En vivo y Finalizada al iniciar y salir de Hub. [Evidencia](../../../docs/reports/qa-taller-ia-educacion/despliegue-2026-12-10.md#prueba-del-webhook-de-zoom-video-sdk-en-producción).
