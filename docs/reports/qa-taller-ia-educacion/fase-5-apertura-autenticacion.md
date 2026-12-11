# Fase 5 · Apertura y autenticación Academy → Hub

Estado: corrección local; sin despliegue. Fecha: 11 dic 2026, CDMX.
Repositorios: Academy y Hub, rama `codex/qa-academy-hub-opening` en los worktrees
de `qa-session-administration`. No se modifica Architect ni la sesión histórica.

El bloqueo del navegador integrado se reprodujo en una regresión antes del
arreglo: el enlace de aula pasaba por la política de navegación web y recibía
«El protocolo no está permitido». Esto confirma esa causa del caso integrado;
no atribuye los intentos fallidos de Chrome a la misma causa sin evidencia.

Hub deriva ahora únicamente la referencia válida desde el origen Academy
configurado y reutiliza el router nativo. Conserva el aula durante el login,
muestra la organización, evita reiniciar SSO por duplicados y confirma el descarte
en main sin eliminar una petición posterior. Un fallo de descarte conserva la
solicitud y ofrece reintento. Academy añade ayuda accesible en tarjetas y ficha:
permitir apertura, usar la misma cuenta o buscar el aula en Sesiones de Hub.

| Caso | Plataforma · rol/organización sintéticos | Resultado local y evidencia | Evidencia pendiente |
|---|---|---|---|
| QA-F5-01 | Academy → navegador integrado · instructor, qa-local | Enlace estricto de organización/ID; navegación cancelada, una pestaña y entrega al router. Parser y servicio real con puertos simulados; contrato de eventos confirmado con Electron 44.9.3. | Recorrido integrado con una compilación completa de Hub y cuentas QA. |
| QA-F5-02 | Navegador integrado · sitios/marcos ajenos | Rechaza origen, subdominio, puerto, credenciales, comandos distintos, parámetros extra, redirección, subframe, pestaña oculta y origen bloqueado. Ventana nueva exige referrer nativo. La política web no se amplía. | Políticas empresariales del entorno de distribución real. |
| QA-F5-03 | Hub · usuario sin login → instructor/alumno | Mantiene referencia en arranque frío y StrictMode; tras login abre la misma antesala sin conectar medios. Login visible con organización, sin UUID ni contenido privado. | Inicio/retorno real de SSO o contraseña con la misma cuenta QA; cookies web y escritorio siguen separadas. |
| QA-F5-04 | Hub · solicitudes concurrentes | Duplicados no reinician SSO y vuelven a enfocar el aula. Lectura inicial tardía no reemplaza petición nueva. Descarte confirmado no resucita al remontar; confirmación tardía no elimina otro destino. | Reinicio real de una instalación y reapertura desde navegador externo. |
| QA-F5-05 | IPC · renderer principal frente a orb/tercero/subframe | Canal allowlisted y wrapper tipado; validación estricta y caller principal actual. Rechaza sender ajeno, orb, subframe, documento externo y ventana destruida. Compara organización e ID antes de retirar. Fallo muestra recuperación. | Pasada del instalador publicado cuando se autorice su distribución. |
| QA-F5-06 | Hub/Academy · otra cuenta/tenant | Suites existentes de SSO y acceso académico siguen aprobadas; el enlace no concede permisos ni emite grants por sí solo. No se cambiaron endpoints ni SQL. | Misma cuenta QA confirmada en ambas apps; cuenta Empresa Demo ausente de agenda y enlace directo denegado. |
| QA-F5-07 | Academy · ficha/tarjeta, escritorio/móvil | Ayuda desplegable, enlaces conservados, traducciones es/en/pt; 20 pruebas aprobadas. Capturas de componentes reales con identidad sintética; sin desbordamiento a 390 px. | Permiso de protocolo y registro del esquema en Chrome/Windows reales. |
| QA-F5-08 | Hub · login escritorio/móvil/teclado | Capturas de componentes reales, organización visible, ID privado oculto y descarte por Enter. Sin conexión a servicios externos. | Validación visual de la aplicación instalada con el tema del usuario. |

[Comandos, resultados, capturas y revisión técnica](../../../openspec/changes/qa-session-administration/reports/fase5-verification.md).

El P1 queda **implementado y verificado localmente**, pendiente de la pasada
operativa. Hace falta integrar/publicar Academy y distribuir una compilación
actualizada de Hub bajo autorización posterior; estar en main no actualiza el
escritorio instalado. No se ejecutaron despliegues, SQL remoto, invitaciones,
conexión audiovisual ni cambios en Zoom durante esta fase.

Siguen abiertos: webhook auténtico de Video SDK a cargo del compañero informado,
confirmación real de inicio/cierre, nueva preparación automática, participante QA
y aislamiento Empresa Demo, publicación regenerada de Architect y P2 de medios,
título y errores transitorios. Se conserva la evidencia histórica de la matriz.
