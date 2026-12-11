# Fase 7 · privacidad y aislamiento Academy–Hub

Fecha: 11 de diciembre de 2026, CDMX. Estado: arreglos y verificación locales.
Se conservaron ambos worktrees, rama codex/qa-academy-hub-opening y cambios sin
commit de fases 5/6. Sin despliegue, SQL remoto, commit, push ni intervención en Zoom.

## Diagnóstico reproducido

Quizzes inactivos estaban incluidos en el snapshot aunque la UI solo mostraba el
activo; no llevaban la clave correcta. Dominio y ruta HTTP reprodujeron la fuga.
Durante la firma de archivos, bloqueo/retiro aún devolvían el snapshot anterior
con HTTP 200. La ficha de Academy entregaba el acuse si el instructor perdía el
rol durante su consulta. Un comando tardío de Hub restauraba can_manage tras
access_denied, not_ready o degradación. Las pruebas fallaron antes de corregir.

Notas, guía, preparación, secciones reservadas y claves correctas ya estaban
filtradas por el servidor. No se inventa una fuga previa: se añade defensa de
contrato ante payloads incompatibles en main y renderer.

## Cobertura derivada de la matriz

| ID | Caso y evidencia local | Resultado y límite |
|---|---|---|
| QA-F7-01 | Antes de compartir, un documento, retiro | Ruta real, dominio y UI: cero → un documento público → cero; solo participant_sections. Faltan perfiles reales. |
| QA-F7-02 | Instructor frente a participante | Instructor conserva preparación/banco; participante sin notas, guía, hash, acuse ni entregas ajenas. No consulta el acuse. |
| QA-F7-03 | Quiz sin publicar, activo y retirado | Solo activo sin correct; instructor conserva banco. Reproducción roja en dominio y HTTP. |
| QA-F7-04 | Agenda/enlace entre tenants | Dos organizaciones, cursos y aulas; cada agenda incluye solo su sesión. 403 de organización y 404 de aula ajena en rutas reales/PGlite. |
| QA-F7-05 | Membresía/asignación/rol/bloqueo durante Storage | Revalidación antes de responder; cuenta bloqueada y organización inactiva denegadas. Auth/Storage simulados. |
| QA-F7-06 | Retiro durante firma; acuse durante degradación | Retiro produce 409; bloqueo/rol revocado 403. Academy tampoco entrega acuse obsoleto. |
| QA-F7-07 | Transporte y respuestas tardías de Hub | Contrato rechaza claves, quiz inactivo, entregas ajenas y documento privado; cambio de cuenta descarta respuesta. Hook evita restauración tardía y aísla aula. |
| QA-F7-08 | UI y perfiles sintéticos | Componentes reales en dos contextos Chromium aislados; publicación/retiro y móvil 390 px sin desbordamiento. Simulación local, sin Auth. |

[Comandos, resultados y revisión técnica](../../../openspec/changes/qa-session-administration/reports/fase7-verification.md).

Los archivos añadidos al material del grupo ya son públicos; staged no se incluye.
Las URLs antes autorizadas duran hasta 900 s; no se revocan descargas previas.
PGlite no acredita contención PostgreSQL independiente ni RLS remota desplegada.

Pendientes separados: plantilla nueva real aprobada en Architect, programación
única y preparación automática sin envío manual; migración de fase 6 sin aplicar;
Chrome/Windows → Hub instalado → login real → misma aula; participante QA y Empresa
Demo en perfiles separados; confirmación audiovisual dependiente del webhook a
cargo del compañero; publicación regenerada de Architect y P2 de reproducción,
título y errores transitorios. Ninguno se marca resuelto por esta evidencia local.
