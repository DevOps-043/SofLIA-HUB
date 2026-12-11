# Entrega propuesta · fases 5–8

## Problema y comportamiento final

Academy puede abrir el aula exacta en Hub y explicar la recuperación del enlace.
Hub conserva la referencia al autenticar y descarta solo una solicitud coincidente.
La programación híbrida verifica la preparación transaccional y muestra un acuse
privado; el participante recibe únicamente lo publicado para su audiencia.
Cambios de rol y respuestas tardías no restauran privilegios. Academy permite
recuperar cargas fallidas, explica el título de plantilla y aísla activación
del reproductor por fuente.

## Orden de entrega

1. Conservar evidencia y receptor Video SDK que ya están en main remoto.
2. Migración 20261211120000_hybrid_preparation_receipt.sql: el usuario confirmó
   su ejecución en SofLIA Learning. No reejecutarla ni cambiar su contenido.
3. Integrar Academy, observar build publicado y commit exacto, comprobar login/API.
4. Integrar Hub sin disparar distribución de instaladores. Distribución/instalación
   y recorrido con cuentas QA siguen como una entrega separada con evidencia.
5. Ejecutar piloto de nueva plantilla y sesión, participante/tenant separado,
   reproducción real y estado audiovisual del mismo ID. No modificar aula histórica.

## Validación

Academy: 396/396 pruebas en 58 archivos; chequeo features conserva diez diagnósticos
preexistentes. Tipos globales no aprobados. Hub: compuerta con Python 3.12.10
disponible; resultados finales en integracion-fases-5-8.md.
Evidencia de fuentes, SQL PGlite, UI y límites en reportes de fases 5–8.

## Riesgos y recuperación

No se promete revocación de descargas ni de URLs ya emitidas (hasta 900 s).
Conservar reservas/vínculos y acuse al revertir aplicación; nunca borrar registros
para eludir idempotencia o reimportar preparación sobre trabajo posterior.
Academy nueva conserva cabeceras negociadas para Hub anterior; Hub nuevo con
Academy anterior no debe afirmar un acuse ausente.
El trigger valida nuevas preparaciones, sin backfill ni cambio de sesiones históricas.
Una falla de despliegue no se resuelve retirando validaciones ni debilitando RLS.

Esta propuesta no es un PR publicado ni acredita un despliegue. La autorización
explícita de commits/push/integración se pidió tras rechazo de la revisión automática.

Autorización explícita recibida después de preparar esta propuesta: commits,
push, main y despliegue Academy; Hub sin instalador. Resultados actuales en
[integración](integracion-fases-5-8.md).
