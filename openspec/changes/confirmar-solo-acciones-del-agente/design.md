## Decisión

Un control manual rutinario de SofLIA ejecuta la acción que indica su botón.
Main valida origen, sesión, permisos, destino y datos antes de producir
efectos. Las ampliaciones de acceso de WhatsApp, las mutaciones compartidas
de Project Hub y las acciones sensibles de otros dominios conservan su
revisión en main. Los formularios de Project Hub reutilizan esa revisión.

Los canales que usa el agente siguen comprobando la autorización en main cuando
corresponde. Acceso completo se consulta en la cuenta activa al iniciar la
operación y su revocación invalida los contextos que dependen del permiso.
La activación requiere consentimiento en la ventana de origen y cancela una
confirmación pendiente en el compositor después de completarse. Los nodos
remotos, el calendario y el correo conservan su autorización de dominio.

Main presenta las sugerencias de contraseña en la vista aislada de SofLIA.
La opción caduca si cambia el documento, el perfil o el control del navegador.
