# Verificación

Lia registró la migración `20261128232408`. La inspección posterior confirmó
`command` de tipo `text` y nullable, el índice único parcial por
`(user_id, command)` válido y las cuatro políticas RLS ligadas a
`auth.uid()`. La migración no requiere rellenar los comandos antiguos.
PostgREST devolvió HTTP 200 al consultar la columna con límite cero. En
PostgreSQL, el rol autenticado sin identidad no pudo ver filas.

Pasaron 13 pruebas del editor y de skills pasivas. Las pruebas de creación
y edición comprueban que el primer clic guarda y devuelve al catálogo sin
otro cuadro de confirmación.

La prueba de escritorio con la cuenta del usuario requiere una sesión
iniciada en SofLIA Hub.
