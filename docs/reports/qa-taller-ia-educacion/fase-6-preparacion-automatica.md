# Fase 6 · Preparación automática de una sesión nueva

Estado: implementada y verificada localmente; sin despliegue ni SQL remoto.
Fecha: 11 de diciembre de 2026, CDMX. Repositorios: Academy y Hub.
Cambio: `qa-session-administration`, rama local `codex/qa-academy-hub-opening`.

La carga automática ya existía en el programador de plantillas. No se observó
una nueva programación en producción durante esta fase. La regresión SQL sí
confirmó una brecha: el finalizador admitía una creación sin `engine_preparation`.
Además, Academy no mostraba un acuse de carga y Hub ocultaba el panel cuando
faltaba preparación, sin distinguir la causa.

Ahora se valida el depósito inicial completo contra el paquete aprobado dentro
de la transacción de creación. Un estado o archivo inválido revierte sesión,
credenciales, vínculo y acuse. El vínculo registra fecha y revisiones de origen.
La ficha de Academy y Hub muestran ese acuse al gestor autorizado. Actualizar
consulta de nuevo; no importa otra vez, crea otra reunión ni reemplaza correcciones.

| Caso | Plataforma · actor/organización sintéticos | Resultado local | Evidencia pendiente |
|---|---|---|---|
| QA-F6-01 | Academy · instructor autorizado | Los orquestadores reales reservan plantilla, copian assets y finalizan sesión/preparación sin envío manual. Reintentar devuelve el vínculo y no vuelve a copiar ni contactar al proveedor. | Plantilla nueva aprobada de Architect y almacenamiento/proveedor reales. |
| QA-F6-02 | Academy · SQL sintético | Test rojo aceptaba preparación ausente. La migración rechaza ausencia y alteraciones de escenas, materiales, quizzes y prácticas; sin sesión, credenciales ni acuse parciales. | Contención y duración del lock en PostgreSQL operativo. |
| QA-F6-03 | Academy · archivos/transporte sintéticos | Fallo de copia impide crear el recurso audiovisual; archivo no adjunto impide confirmar. Reserva y recuperación existentes conservan identidad. | Copia/signed URLs con el bucket real y fallos de red reales. |
| QA-F6-04 | Academy → Hub · instructor | Transformación real → persistencia PGlite → lectura autorizada → proyección del snapshot conserva plan, documentos y revisiones. UI de ambas apps muestra el mismo acuse CDMX. | API Next/PostgREST y cliente Hub completo conectados entre sí. |
| QA-F6-05 | Academy · respuesta perdida y corrección | Vínculo, fecha, estado y credenciales se conservan al reintentar. Una preparación con otra revisión se distingue como modificada y no se reimporta. | Reapertura real de la misma sesión nueva con la cuenta QA. |
| QA-F6-06 | Academy y Hub · participante/tenant ajeno | No se consulta el acuse privilegiado para participante; tenant ajeno denegado; preparación/acuse excluidos de la proyección. Hub rechaza filtración o acuse disponible sin preparación. RLS y permisos públicos comprobados. | Participante QA inscrito y Empresa Demo en perfiles separados. |
| QA-F6-07 | Hub anterior/Academy anterior · contratos | Campo negociado solo con cabecera específica; cliente anterior conserva respuesta estricta. Sin acuse no se inventa fecha, entrega ni importación. | Matriz de versiones instaladas tras una distribución autorizada. |
| QA-F6-08 | Academy/Hub · escritorio, móvil, teclado | Disponible, ausente, modificada e indisponible; ayuda y consulta de recuperación. Capturas de componentes reales, 390 px sin desbordamiento y actualización por teclado, sin importar. | UI del escritorio instalado y accesibilidad del recorrido completo. |

[Verificación, comandos, revisión técnica y capturas](../../../openspec/changes/qa-session-administration/reports/fase6-verification.md).

La nueva migración de Academy es `20261211120000_hybrid_preparation_receipt.sql`.
Se ejecutó y reejecutó solo en la base sintética, también con datos existentes. No rellena fechas históricas ni
toca el contenido de sesiones existentes. Un futuro despliegue requiere aplicar
primero la migración en SOFIA, publicar Academy y distribuir Hub, con autorización
separada. El ID, plantilla, preparación y video de la sesión histórica se conservan.

Continúan pendientes el recorrido operativo de esta fase, apertura/login real,
privacidad con participante y Empresa Demo, confirmación audiovisual dependiente
del webhook Zoom delegado al compañero, publicación regenerada de Architect y P2
de medios/título/errores transitorios. Ninguno se cierra con evidencia sintética.
