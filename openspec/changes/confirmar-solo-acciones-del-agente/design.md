## Decisión

Un control manual de SofLIA ejecuta la acción que indica su botón. Main sigue
validando origen, sesión, permisos, destino y datos antes de producir efectos.
Los selectores de archivos y las solicitudes de autenticación del proveedor
continúan siendo parte de la operación.

Los canales que usa el agente siguen comprobando la autorización en main cuando
corresponde. Acceso completo se consulta en la cuenta activa al iniciar la
operación y su revocación invalida los contextos que dependen del permiso. Para
los nodos remotos, la interfaz y las herramientas del agente tienen entradas
tipadas distintas que comparten servicio y validaciones.
Activar Acceso completo cierra las solicitudes del agente que ya esperaban
respuesta. Las siguientes acciones consultan el nuevo modo.

Las sugerencias de contraseña se muestran en la barra del navegador. La opción
caduca si cambia el documento, el perfil o el control, y el renderer recibe
únicamente el identificador, el sitio y el tipo de sugerencia.
