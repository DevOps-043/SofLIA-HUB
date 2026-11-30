## Decisions

- Mantener la frontera de identidad, ventana, organización y owner/admin antes
  de leer el estado físico o cambiarlo. La vinculación inicial se completa con
  el QR oficial de WhatsApp. Un transporte ya emparejado usa las credenciales
  locales que también permiten la restauración desde main.
- Clasificar en main con la configuración vigente. Pulsar «Guardar permisos»
  aplica la concesión o revocación con validación del administrador. Cada
  herramienta se ejecuta bajo sus guardas de dominio. La revisión se reserva
  para cambios de número maestro, apertura de listas y cambios de grupo que
  puedan ampliar el alcance.
- La lista de contactos también influye en destinatarios de avisos. Main
  confirma altas y cualquier cambio que redirija el resumen diario. Una
  edición de permisos que conserva el destinatario efectivo no lo modifica.
- Mantener una edición IPC de la configuración de WhatsApp a la vez en el panel
  heredado. Rechazar si cambia la configuración revisada durante el diálogo,
  incluso por el agente. La conexión conserva la deduplicación del transporte.
- Preparar los cambios de permisos por número en Ajustes y guardar el conjunto
  en una llamada. Si falla o se cancela, conservar el borrador visible.
- Mantener el editor de skills y los controles de ejecución por herramienta.

## Rollback

Revertir el cambio de main y Ajustes juntos. No hay cambios de esquema ni de
formato de configuración.
