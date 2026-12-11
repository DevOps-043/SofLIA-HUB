## Why

El QA del taller «IA en la educación: diseña una actividad de aula» necesitó SQL para reasignar y reprogramar una sesión histórica. La asignación del curso y la sesión son independientes y el producto no explica ni permite resolver esa diferencia.

## What Changes

- Mostrar instructor del curso y de la sesión, con diagnóstico limitado por rol.
- Añadir confirmación administrativa para reasignar y reprogramar sesiones elegibles conservando el aula.
- Revalidar permisos e instructor destino en una transacción con control de versión y auditoría.
- Registrar inicio/fin de Video SDK solo mediante eventos auténticos y reflejar su confirmación en Hub.
- Cubrir Academy y los contratos de agenda/estudio de Hub con regresiones sintéticas.
- Registrar cobertura y brechas en la matriz. La fase 2 corrige «Sesión conectada» frente a «Horario en curso · sin iniciar» mediante confirmación firmada de Video SDK.
- Fase 4: guiar «Programar sesión» en Academy hacia las plantillas aprobadas del curso o su sesión ya vinculada y reservar la plantilla antes de cualquier efecto externo, sin sustituir vínculos históricos.
- Fase 5: derivar los enlaces de aula de Academy a la vista nativa de Hub, conservar la solicitud durante el login y ofrecer recuperación explícita cuando el navegador externo no abre la aplicación.
- Fase 6: verificar la preparación automática de sesiones nuevas, rechazar finalizaciones incompletas y mostrar un acuse persistido y privado en Academy y Hub sin repetir la importación.

## Capabilities

### New Capabilities

- `academy-session-administration`: consulta, edición administrativa y confirmación del ciclo de vida de sesiones.
- `academy-hybrid-scheduling-guidance`: diagnóstico previo por curso, acceso a la plantilla vigente y programación sin duplicados por reintento o concurrencia.

### Modified Capabilities

Ninguna. Los contratos públicos de catálogo y estudio de Hub se conservan.

## Impact

Academy: features/live, API /api/{orgSlug}/live/{sessionId}, migración aditiva SOFIA Learning y traducciones ES/EN/PT. Hub: pruebas de contrato y documentación OpenSpec/QA; sin nuevos canales IPC, dependencias ni cambios de empaquetado. Implementación en worktrees hermanos de Academy y Hub. No incluye despliegue, SQL remoto, edición de sesiones con actividad o invitaciones vigentes, ni rediseño de audio, video, chat o grabación. La fase 2 agrega el webhook firmado de Video SDK y negocia el estado académico del estudio, conservando el canal IPC existente.

La fase 4 añade en Academy el GET de guía por curso y la reserva privada por
plantilla previa al proveedor. Reutiliza los endpoints existentes de revisión y
programación híbrida. Hub solo recibe documentación OpenSpec/QA en esta fase;
no cambia su código runtime. La creación estándar, la finalización transaccional
y la reprogramación administrativa existentes se conservan.

La fase 5 modifica el navegador integrado, el enrutamiento nativo y la antesala
de autenticación de Hub, además de la guía de apertura de Academy. Añade solo
`learning-live:dismiss-pending` para descartar una referencia pendiente por
coincidencia, con handler, allowlist, preload y wrapper tipado. No permite esquemas
arbitrarios, no abre medios, no copia tokens al enlace ni modifica el protocolo SSO.
Entrega exclusivamente local, sin push, despliegue, SQL remoto ni cambios de Zoom.

La fase 6 añade una migración aditiva de SOFIA en Academy, acuse de preparación
por sesión y negociación explícita del snapshot para Hub. No añade canales IPC
ni modifica contenidos de sesiones históricas. Sin despliegue ni SQL remoto.

La fase 7 refuerza privacidad por audiencia: solo quiz activo para participantes,
revalidación de publicación/bloqueo tras firmar archivos y del acuse tras consultar
persistencia. Hub valida el snapshot y ordena respuestas para no restaurar permisos
anteriores. Sin canales IPC ni migraciones nuevos.

La fase 8 cubre el P2 local de la matriz: recuperación de lecturas fallidas de
Talleres híbridos, explicación del título de aula y aislamiento del estado del
reproductor al cambiar proveedor. Se verifica un MP4 sintético con reproducción
nativa y contratos de YouTube/Vimeo sin acceder a videos ni cuentas reales.
