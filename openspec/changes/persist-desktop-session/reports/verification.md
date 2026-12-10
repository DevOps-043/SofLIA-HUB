# Verificación de continuidad de sesión

## Comportamiento

| Escenario | Evidencia |
|---|---|
| Cierre y reapertura dentro del plazo | La prueba reconstruye el coordinador desde la marca guardada y conserva el plazo restante. El Hub conserva sus credenciales vigentes. |
| Inicio al cumplir siete días | La prueba comprueba el límite exacto, la caducidad durante el apagado y el retiro de credenciales antes de cargar los SDK. |
| Uso y renovaciones | La interacción guarda la última actividad. La revalidación automática conserva la marca existente. |
| Carreras de renovación SOFIA | La prueba comprueba que main renueva antes de crear el Hub y deja de consumir el refresh token cuando el Hub lo asume. Las demás solicitudes siguen saliendo al proveedor. |
| Caída temporal | La copia cifrada se conserva al recibir un error recuperable. El renderer mantiene la espera y reintenta la restauración con una sesión simulada. |
| IPC y publicación antigua | Una fuente ajena no puede consultar o preparar el estado. Tras la caducidad una publicación sin preparación se rechaza y el documento nuevo puede publicar una identidad verificada. |

## Resultados

- Pruebas dirigidas de autenticación, escritorio y las vistas implicadas con Vitest. 172 casos aprobados después de ajustar la pantalla de recuperación para preservar el acceso cuando la restauración ya terminó.
- `npm run typecheck`. Aprobado.
- `npm run lint:changed`. Aprobado sin deuda nueva.
- Documentación, arnés y OpenSpec estricto. Aprobados.
- `npm run verify:pr` aprobó sus primeras etapas y 70 pruebas de calidad. Se detuvo en el primer intento al detectar que el host tenía Python 3.15.
- `npm run python-tools:test`. Aprobado con 33 casos tras preparar Python 3.12.11 en un directorio temporal mediante el script del repositorio. El override se limitó al proceso de pruebas.
- Suite general final con Vitest y cobertura V8. Se ejecutó con seis trabajadores y un reintento permitido. Pasaron 7.893 casos y se omitieron 5. El verificador de cobertura aprobó 64,90 % de líneas, 62,85 % de sentencias, 59,55 % de funciones y 56,40 % de ramas.
- Prueba nativa con tres arranques separados de Electron y un perfil temporal. La primera ejecución guardó credenciales ficticias. La segunda comprobó su conservación justo antes del límite. La tercera comprobó su retiro al vencer el plazo y la conservación de las preferencias.

## Revisión adversarial

Se revisaron el límite durante suspensión, la carrera entre una publicación anterior y la limpieza por inactividad, las fuentes IPC, la rotación nativa en segundo plano y la pérdida temporal de conexión. El IPC de caducidad sólo devuelve un booleano. El estado de prueba usa reloj, ventanas y respuestas Auth simulados.

La prueba nativa cubre la persistencia de Chromium entre procesos con un reloj controlado. Queda pendiente verificar un reinicio físico de Windows con una cuenta real de SOFIA. La vigencia del proveedor sigue siendo requisito para recuperar el acceso.
