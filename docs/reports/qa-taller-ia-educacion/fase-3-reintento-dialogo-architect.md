# Tercera fase de resolución · reintento de Diálogo con SofLIA en Architect

Estado: corrección local implementada, sin despliegue ni SQL remoto. Fecha:
10 de diciembre de 2026, CDMX. Alcance solicitado: bloqueo de reserva del
reintento selectivo de DIALOGUE de la lección 1.1.

## Diagnóstico y corrección

La definición anterior de la reserva exige un paquete en generación/corrección/
rechazo y una lección NEEDS_FIX o BLOCKED. El modal permite iterar una lección
APPROVABLE de un paquete PHASE3_APPROVED; marcar para corrección solo cambiaba
la lección. Las dos combinaciones reproducen MATERIAL_RETRY_CONFLICT con el SQL
anterior en una base efímera. El error RPC exacto del taller en producción no
se obtuvo: esta causa está demostrada localmente, no confirmada retrospectivamente
para todas las fallas remotas.

La migración aditiva `20261210010000_reopen_material_lesson_corrections.sql`
permite reservar desde el estado real del paquete y retira QA atómicamente.
Marcar para corrección mantiene coherentes paquete y lección sin consumir intentos.
Conserva versión, límites, locks y guardas de iteración. Envío y decisión QA
comparan versión, estado y fecha para rechazar aprobaciones iniciadas antes de
la corrección. El marcado firmado incluye el snapshot autorizado; no toma una
lectura nueva como autorización para sobrescribir generaciones posteriores.

El usuario recibe mensajes distintos de conflicto, capacidad e indisponibilidad,
con referencias seguras para soporte. El modal explica la nueva validación/QA y
oculta el formulario mientras la lección está en proceso.

## Cobertura de la matriz

| ID | Caso original o regresión necesaria | Resultado local | Evidencia faltante |
|---|---|---|---|
| QA-F3-01 | Reintento rechazado tras ejecutar la migración anterior | Reproducido con SQL anterior; reserva desde paquete aprobado y lección lista corregida con SQL nuevo. También admite el desajuste histórico NEEDS_FIX bajo aprobado. | Error RPC exacto y catálogo del entorno real. |
| QA-F3-02 | Regenerar solo Diálogo con SofLIA, lección 1.1 | Acción autoriza, reserva y despacha solo DIALOGUE con la versión e iteración reservadas; generación valida el conjunto con la distribución vigente. | Generación y validación reales del taller con proveedor autorizado. |
| QA-F3-03 | Conservar MP4 interno y cuatro asignaciones | SQL conserva videos de cuatro lecciones y tres lecciones ajenas; generación selectiva no escribe videos y conserva referencias sintéticas de MP4/asignación. | Verificar las cuatro asignaciones reales y reproducir el MP4. No se inspeccionaron archivos reales. |
| QA-F3-04 | «QA aprobado» frente a materiales que requieren corrección | Reserva/marcado retiran aprobación y DoD; una decisión QA obsoleta no puede restaurarla. El diálogo de distribución anterior sigue rechazado; el hash no se modifica para aprobarlo. | Nueva aprobación conjunta y habilitación real de «Publicar». No se publicó. |
| QA-F3-05 | Mensaje genérico que recomienda migración | Conflicto, dos lecciones activas y falla de infraestructura se distinguen sin mostrar SQL ni datos del proveedor; soporte recibe referencia estable. | Conciliar la referencia con la falla original de producción. |
| QA-F3-06 | Permisos y recuperación | Identidad previa, filtro por organización activa y reautorización del artefacto; clientes anon/authenticated sin ejecución RPC. Fallo de despacho recupera su iteración y cola. | Pasada con cuentas reales de SofLIA y Empresa Demo. |
| QA-F3-07 | Doble solicitud, capacidad y datos obsoletos | Solo una reserva avanza el intento; rechazos preservan datos/QA. No se puede marcar sobre una iteración ya reservada ni aplicar QA sobre un paquete cambiado. | Contención con conexiones PostgreSQL independientes; PGlite serializa. |
| QA-F3-08 | Selección y claridad en la interfaz | Modal y hook reales: DIALOGUE seleccionado, prevención de doble envío, aviso de nueva QA, teclado y móvil 375 px con botón alcanzable. | Pasada integrada contra Next/PostgREST reales; el transporte visual es sintético. |

## Verificación y entrega

Regresión local de materiales: **49/49** (34 generación, 5 recuperación,
10 acciones/seguridad/QA). SQL en PGlite: **12/12**, incluyendo ejecución repetida
de migraciones, permisos y preservación. Suite de impartición: **119/119** fuera
de la red virtual del sandbox. QA visual local aprobado y capturas inspeccionadas.
Tipos, lint y **`npm run verify:pr` aprobados**. La compuerta completa se ejecutó
fuera del sandbox para permitir Chrome, temporales y pruebas por loopback.
El reporte OpenSpec conserva los intentos fallidos iniciales y sus resoluciones,
la auditoría documental acotada y las limitaciones de esta verificación local.

El código vive en `D:/Pulse Hub/courseforge`, rama
`codex/qa-architect-dialogue-retry`, sin commits ni push. AGENTS.md de Architect
exige usar el checkout principal. La migración está preparada y ejecutada solo en
la base efímera de pruebas. Los P0 previos y sus worktrees se conservan.

- [Cambio OpenSpec de Architect](https://github.com/DevOps-043/courseforge/blob/codex/qa-architect-dialogue-retry/openspec/changes/fix-approved-material-retry/proposal.md).
- [Verificación, revisión adversarial, capturas y límites](https://github.com/DevOps-043/courseforge/blob/codex/qa-architect-dialogue-retry/openspec/changes/fix-approved-material-retry/reports/verification.md).

## Bloqueos y siguiente pasada

Producción conserva el resultado fallido histórico. Quedan pendientes la aplicación
autorizada de la migración/código, el reintento real, nueva validación y QA,
habilitación de Publicar y verificación del MP4 y asignaciones reales. No se solicita
despliegue en esta entrega. Siguen pendientes la programación desde plantilla nueva,
apertura/autenticación Academy→Hub, privacidad con participantes y la pasada real
de los P0 de fases 1 y 2. Esta corrección local no cierra esos casos.
