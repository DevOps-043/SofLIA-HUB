# Grabación y repeticiones de webinars

El importador de Learning está activo y el archivo privado se verificó con una sesión de prueba de Video SDK.

Soflia utiliza anfitriones Zoom centrales; el instructor no vincula ni paga una
cuenta individual. La plataforma debe disponer de capacidad cloud/webinar.
Todos los eventos nuevos del aula requieren automático cloud. La fuente de verdad
del archivo, autorización, trabajos y publicación es Learning/SOFIA.

El runtime SDK observa recording-change y transmite solo estados validados por
ventana, origen y nonce. Un comando aceptado no significa Grabando ni archivo listo.
El estado ready confirma la copia privada en Soflia. El aula del Hub no muestra
el bloque informativo de grabación automática; su retirada no desactiva la
política del proveedor ni modifica el archivo o las repeticiones en Learning.
Hub no ofrece permisos para grabar ni la opción Permitir ver después en Learning,
ni envía intención de publicación desde el estudio. La preferencia de repetición
se configura exclusivamente en Learning por el usuario autorizado. La grabación
automática y el archivo privado siguen siendo independientes de esa preferencia.
No existe un interruptor docente para desactivar la política de grabación.
La recuperación SDK de inicio queda detrás de aprobación de su PoC.

El contrato recordings se transporta por learning-live:studio y las cuatro capas
existentes, sin nueva API genérica del preload. Main verifica actor/sesión/edición
y URLs efímeras exclusivamente del bucket privado live-recordings de Supabase.
El snapshot no recibe credenciales administrativas, IDs Zoom ni object_keys;
la concesión de vídeo solo lleva las URLs firmadas necesarias para reproducirlo.
El SDK está aislado y nunca recibe credenciales de Storage.

La fuente del contrato es Learning; el sincronizador incluye
live-studio.contract.ts, live-studio-domain.ts y recordings/contract.ts.
LEARNING_CHECKOUT señala el checkout durante desarrollo, sin dependencia externa
en el paquete entregado.

El procedimiento operativo canónico del servidor está en el repositorio Learning,
docs/live-recordings.md. Incluye las cinco migraciones SOFIA, anfitriones centrales,
privacidad/retención Zoom, S3, FFprobe, proceso duradero, cuotas, purga/hold,
reconciliación, scripts de mantenimiento y rollback sin borrar vídeos.
Las cinco migraciones se aplicaron en SOFIA/Learning el 14 de octubre de 2026,
con autorización del usuario, desde el editor SQL del navegador. Se verificaron
historial e integridad, RLS, permisos y bucket privado. La recepción, reproducción
y publicación autorizada de una clase reciente siguen pendientes de verificación.
[Comprobación de grabaciones del 10 de diciembre](../../openspec/changes/implement-live-studio-runtime/reports/2026-12-10-screen-share-and-recordings.md).

Revisión y evidencia de este cambio: [reporte de grabaciones](../../openspec/changes/record-webinars-and-publish-replays/reports/implementation.md).
El estudio conserva su [operación previa](live-studio-runtime.md) y sus vínculos
locales de escenas; grabar solo captura lo efectivamente emitido al proveedor.
