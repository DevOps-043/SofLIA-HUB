# Verificación de confirmaciones en Ajustes

## Guardado directo de permisos de WhatsApp

La decisión posterior retira la revisión adicional al pulsar «Guardar
permisos». Las pruebas del handler verifican que un administrador puede
habilitar o retirar permisos de herramientas directamente. Un actor ajeno,
un miembro sin rol de administración y un permiso desconocido se rechazan
antes de persistir.

En el checkout de desarrollo, aprobaron 100 pruebas dirigidas en cinco
archivos. La revisión del número maestro sigue sujeta al contexto vigente.
Vite reinició la instancia de Electron que estaba abierta y se comprobó que
el compilado cargado incluye el guardado directo. `npm run verify:pr` completó
con 7 811 pruebas aprobadas y 5 omitidas.

## Verificación anterior

- `npm run test -- <archivos dirigidos>` aprobó 196 pruebas en 11 archivos.
- `npm run typecheck`, `npm run lint:changed`, `npm run docs:check`,
  `npm run docs:system:check`, `npm run harness:validate` y
  `npm run openspec:validate` aprobaron.
- `npm run verify:pr` aprobó con el intérprete preparado mediante
  `node scripts/quality/prepare-test-python.mjs`. La suite con cobertura
  registró 7 796 pruebas aprobadas y 5 omitidas, además de los 70 casos del arnés.

## Cobertura dirigida

| Flujo | Resultado verificado |
| --- | --- |
| WhatsApp heredado y channels | Un administrador puede iniciar la conexión sin diálogo del Hub. Se rechazan actores, orígenes y miembros sin permiso. |
| WhatsApp en Ajustes | Varias selecciones de un número generan un guardado. Una cancelación conserva el borrador y una respuesta exitosa refleja los permisos persistidos. |
| Cambios de acceso | Se distingue la revocación simple de la concesión, el cambio de maestro y la apertura de lista o grupos. Un resultado tardío no aplica contra otra configuración. |
| Destinatarios | Las altas se revisan aun con el filtro apagado. Cambiar el destino del resumen diario exige revisión. Cambiar permisos sin cambiar el destinatario no reconfigura el resumen. |
| Telegram | La prueba de conexión no solicita confirmación. Si cambian las credenciales durante la consulta, el resultado anterior se descarta. |
| Skills | Las pruebas del editor personal y de las reglas pasivas ejercitan el guardado directo. La ejecución de herramientas y procedimientos conserva sus controles propios. |

## Revisión de autorización

- Las decisiones de revisión viven en main y se toman después de comprobar la
  sesión, el contexto organizacional y el rol. Se reutilizan los canales tipados.
- Quitar el último número de una lista activa abre el filtro. Quitar el maestro
  desactiva el límite por herramienta. En ambos casos, main exige revisión.
- La revisión cubre alias telefónicos con sufijos comunes y cambios de la
  configuración mientras el diálogo está abierto.
- Envíos de comunicaciones y Gmail, calendarios, nodos remotos, protección de
  documentos y mutaciones compartidas de Project Hub conservan sus guardas
  de dominio. Voz local ya recuerda consentimiento por usuario y configuración.

La vinculación y los diálogos nativos se verificaron con dobles de prueba.
No se emparejó una cuenta personal ni se enviaron mensajes reales.
