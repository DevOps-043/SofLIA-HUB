# Integración de fases 5–8

Estado: Academy publicada y Hub integrado sin instalador, 11 dic 2026, CDMX. Los apartados previos registran el avance cronológico; el cierre de entrega figura al final.

El usuario autorizó continuar la entrega y confirmó que ejecutó
`20261211120000_hybrid_preparation_receipt.sql` en **SofLIA Learning**.
Se registra como aplicada según confirmación del usuario, no como comprobación
remota independiente. No se volvió a ejecutar SQL. El archivo conserva su contenido
exacto; no se modifica una migración ya aplicada por corregir su comentario histórico.

Bases de QA: Hub 84c2b82a y Academy 5df5e5863. Main remoto avanzó a
Hub 1aee93f8 (evidencia del webhook en otra aula QA) y Academy 5e4a42c2f
(corrección del receptor Video SDK). Preservar ambas incorporaciones al integrar.
No intervenir Zoom ni convertir esa evidencia en QA del taller.

La máquina dispone de Python 3.12.10 en
D:/Pulse Hub/SofLIA-HUB/.tmp/hybrid-python312/python.exe. Se usa por proceso
mediante SOFLIA_TEST_PYTHON, sin cambiar configuración del proyecto.

Pendientes antes de publicar: revisión adversarial propia del conjunto, conciliar
main remoto, regresiones, gate y registro de commit desplegado. No archivar
OpenSpec ni afirmar revisión independiente o piloto completo.

## Revisión previa de entrega

Regresión ampliada Academy: 396/396 pruebas en 58 archivos, incluyendo toda el
área live, reproductor y medios privados. Se ejecutó antes de conciliar el main
que incorpora el webhook; tras integrar se debe repetir la suite afectada de
video-lifecycle y el conjunto que cambie durante la conciliación.

Revisión adversarial propia del conjunto: derivación desde origen Academy
configurado y documento principal, denegación de subframes y política bloqueada,
descarte por identidad exacta de referencia, preparación/acuse solo instructor,
proyección de quiz activo sin claves, estado obsoleto rechazado, URLs de archivos
limitadas al estado proyectado y TTL documentado, recuperación sin POST repetido.
No se encontraron cambios de dependencias ni configuración local/secreta.
La revisión independiente antes de archivar sigue pendiente.

La revisión automática rechazó el primer intento de commit por la restricción
inicial de no crear commits/push sin autorización explícita. No se ejecutó ese
comando. Se presentó al usuario una autorización concreta para commits, push,
integración de main y despliegue Academy, manteniendo Hub sin instalador.
Sin respuesta no se ejecutará ninguna de esas operaciones.

## Autorización y conciliación

El usuario autorizó expresamente commits, push, integración en main y despliegue
de Academy; Hub sin instalador. Se acotó el staging a las rutas revisadas tras
un rechazo preventivo de git add --all; no se incluyó trabajo de los originales.

Academy: commit 87cbb3ab6, conciliación ab1812750 y entrega f45588869dd35f534cb4c599a099890ee44888af.
Push de rama QA y avance normal de main confirmados. Netlify inició despliegue
production/main 6b1c7d1c1890430396b78175 para ese commit; estado inicial building.
No se declara publicado todavía. La URL del repositorio redirige a SofLIA-Academy.
Tras conciliar main: 45/45 pruebas en cuatro archivos (lifecycle, privacidad,
preparación y fronteras).

Hub: commit 9bfdca16, conciliación f9a8e808. Único conflicto en tasks.md: se
conservó evidencia de webhook ya incorporada por otro trabajo y las fases 5–8.
Regresión focalizada posterior: 91/91 en diez archivos. Sin publicación de
instalador. La compuerta global ya pasó Python 3.12 (33 casos), tipos y lint;
la suite completa con cobertura está ejecutándose y registró timeouts ajenos
al área modificada. No se declara aprobada.

## Publicación Academy comprobada

Netlify 6b1c7d1c1890430396b78175 quedó ready y publicado el 11 dic 2026
a las 16:49:43 CDMX para f45588869dd35f534cb4c599a099890ee44888af.
Se verificó published_deploy del sitio fab9aaa1-0c4d-4924-bff6-bb91aa1b4cb7
y main remoto con el mismo hash. Login /auth: HTTP 200. POST sin identidad
a /api/auth/live/studio y /catalog: HTTP 401, Cache-Control no-store.
Son smoke checks sin cuenta: no acreditan matrícula, estudio, contenido ni vídeo
real autenticado. No se alteraron datos ni Zoom.

## Resultado de compuerta Hub

verify:pr con Python 3.12.10 aprobó las etapas previas, 71 tooling, 33 Python,
tipos y lint incremental. La suite global con cobertura ejecutó 8009 pruebas:
8001 aprobaron, 5 omitidas y 3 fallaron por timeout de 15000 ms. Archivos:
background-teams.test.ts (generación de documento con marca),
bootstrap-environment-order.test.ts y desktop-agent-service.test.ts.
685 archivos aprobaron, tres fallaron y dos quedaron omitidos (690 ejecutados).
No se generó resumen final de cobertura ni se aprobaron sus umbrales.
Estos archivos no tienen cambios en el diff contra main; eso no demuestra
por sí solo que el fallo sea preexistente. Se repiten focalizadamente con
un worker sin ampliar timeout ni modificar aserciones. No declarar gate aprobado.

Repetición focalizada de las tres suites: **73/73 aprobadas**, un worker,
mismos timeouts/aserciones y sin cobertura. Esto acota sensibilidad a la pasada
global, pero no aprueba el gate ni sus métricas y no demuestra causalidad previa.
Hub se integra con esta limitación registrada y **sin instalador**; la validación
global y la revisión independiente permanecen abiertas antes de distribuir.
La publicación de Academy no acredita el piloto autenticado.

## Cierre de integración confirmado

Push de Hub confirmado por Git: main avanzó de 1aee93f8 a
519c7cdc66655e6132b97c96c0384f0bc17bfe24. La consulta de referencias remotas
confirmó ese mismo hash en main y codex/qa-academy-hub-opening. No se publicó
instalador. Academy permanece publicada en f45588869; ambos worktrees estaban
limpios al comprobar la entrega, antes de añadir esta constancia documental.

Permanecen pendientes el gate global/cobertura de Hub, revisión independiente
y QA operativo con instalación y cuentas reales, nueva plantilla aprobada,
programación única/preparación automática y reproducción real de medios.
La evidencia externa del webhook continúa separada del piloto de este taller.
