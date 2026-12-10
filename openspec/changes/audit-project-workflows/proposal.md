## Why

El recorrido del proyecto de prueba mostró que Archivos queda sin destino cuando la carpeta del proyecto se creó con otro perfil o se movió. La revisión del cliente detectó que el listado omite las páginas siguientes, que las tareas canceladas suman avance y que la edición del registro queda sin acceso desde el panel. El seguimiento con la compilación autenticada mostró que faltaba el contrato desplegado de equipos, Ciclos sólo permitía consultar y Actividad quedaba vacía después de guardar.

## What Changes

- Recuperar desde Archivos una carpeta local con manifiesto activo del mismo proyecto.
- Paginar el listado lateral en el espacio vigente.
- Distinguir tareas completadas y canceladas y usar el mismo corte de vencimiento en panel y tarjetas.
- Permitir editar los datos básicos del proyecto desde el panel de gestión y conservar la revisión abierta.
- Permitir crear ciclos desde el proyecto y asignar las tareas a ciclos del equipo.
- Registrar actividad de escrituras con identidad verificada y mostrar la carga de trabajo por responsable.
- Verificar el entorno instalado, la compilación del worktree con el proyecto de QA y las mutaciones en la base efímera.
