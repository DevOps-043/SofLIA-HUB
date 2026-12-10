# Integración de QA en main

10 de diciembre de 2026. Autorización explícita del usuario: Hub queda en main;
Academy y Architect se integran y despliegan con sus migraciones.

Hub combina `e1b0ba10` con `6e384ebf` en el worktree QA. Único conflicto:
inventario documental. Se conservaron las incorporaciones de main y se recalculó
el inventario: 885 archivos de prueba, sin eliminar pruebas ni fuentes.

Verificación del árbol integrado: `npm run typecheck` aprobado; seis archivos de
regresión, 58/58 casos aprobados; `HARNESS_BASE_REF=origin/main npm run lint:changed`
aprobado, 16 archivos sin deuda nueva. `git diff --check` aprobado.

`npm run verify:pr` aprobó adaptadores, arnés, suministro, integridad CI, runtime
Electron, documentación (1230 Markdown), semilla, OpenSpec (174 elementos) y
71/71 pruebas de tooling. Se detuvo en Python: falta 3.12.x. No alcanzó cobertura;
no se declara aprobada la compuerta completa. Es el requisito ya registrado en
las fases anteriores, no se instalaron intérpretes ni se relajaron controles.

Revisión adversarial propia: el contrato opcional de ciclo de vida conserva las
capacidades de salas/tutor de main. Se mantienen limpieza de respuestas tardías,
separación de acceso y confirmación auténtica. Sin nuevos IPC ni credenciales.

El commit de integración usa `[skip ci] [skip netlify]` para que actualizar main
no dispare el workflow de empaquetado/publicación. No equivale a publicar una
versión de escritorio. Reversión: revertir el merge conservando ambos padres;
no borrar auditoría ni reservas. La revisión independiente y el piloto audiovisual
real siguen pendientes; OpenSpec permanece abierto.

Academy y Architect se publicaron después con autorización explícita y cinco
migraciones aplicadas. Netlify confirmó los commits de código esperados; el
[registro operativo](../../../../docs/reports/qa-taller-ia-educacion/despliegue-2026-12-10.md)
conserva IDs de deploy, verificación y la configuración externa pendiente.
