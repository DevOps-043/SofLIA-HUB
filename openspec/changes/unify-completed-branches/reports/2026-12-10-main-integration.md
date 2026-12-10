# Integración de ramas en main del 10 de diciembre de 2026

La base local y remota de `main` era `24d44ef7`. La integración avanzó primero
al commit `74f89f84`, etiquetado como `release-1.0.0-unsigned-windows-r2`. Ese
commit produjo la [publicación 1.0.0](https://github.com/DevOps-043/PulseHub-SofLIA-releases/releases/tag/v1.0.0),
según el [flujo de publicación completado](https://github.com/DevOps-043/SofLIA-HUB/actions/runs/47566099996).

## Cambios integrados

- `codex/driver-check-harness` y `codex/persist-desktop-session` en `5347a19c`.
- `codex/audit-project-workflows` en `3cddf5d8`.
- `codex/fix-studio-screen-share` en `1ca9f70a`.
- `origin/codex/fix-iris-account-bootstrap` en `68801196`.
- `origin/codex/hybrid-publication-bridge` y su antecedente
  `origin/codex/live-session-preparation` en `1f78da70`.

La integración conserva el contrato vigente del aula, incluida la tutoría,
la identidad y las restricciones de salas. Incorpora el panel de preparación
y documentos, el alta inicial de cuentas de IRIS y las pruebas de ambas
ramas. El inventario quedó en 550 canales y 883 archivos de prueba.

## Verificación

- Pasaron 120 pruebas dirigidas de sesión, IRIS, Proyectos, navegación al aula,
  documentos y video del Estudio.
- Pasaron la validación documental y la validación estricta de la preparación
  de sesiones. La comprobación de Git confirmó que las ramas locales y
  remotas del repositorio eran antecesoras del resultado integrado.
