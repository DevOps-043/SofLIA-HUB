## Why

El acceso de escritorio puede perderse tras un reinicio. Main y la ventana del Hub renuevan la misma sesión SOFIA de forma independiente y pueden dejar copias de la credencial en distintas generaciones. El dispositivo también necesita un límite por falta de uso.

## What Changes

- Caducar la sesión local después de siete días sin interacción con el Hub.
- Conservar credenciales vigentes al cerrar y reabrir la aplicación o reiniciar el equipo.
- Coordinar la renovación de SOFIA cuando el Hub está abierto y conservar el estado durante fallos temporales de autenticación.
