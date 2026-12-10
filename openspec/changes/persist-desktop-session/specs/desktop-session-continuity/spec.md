## ADDED Requirements

### Requirement: Continuidad en el dispositivo

SofLIA SHALL restaurar una sesión válida del mismo perfil al reabrir o reiniciar dentro de los siete días posteriores a la última interacción.

#### Scenario: Uso regular y reinicio
- **WHEN** la persona vuelve a SofLIA dentro del plazo y Auth acepta la sesión
- **THEN** el Hub restaura su acceso sin pedir credenciales

#### Scenario: Plazo de inactividad cumplido
- **WHEN** transcurren siete días desde la última interacción con el Hub
- **THEN** se retiran las credenciales locales y se pide iniciar sesión al volver

#### Scenario: Renovación automática
- **WHEN** se renueva un token o se ejecuta una tarea en segundo plano
- **THEN** el plazo de actividad conserva su valor

#### Scenario: Interrupción de red
- **WHEN** Auth falla temporalmente al renovar una sesión vigente
- **THEN** se conserva la credencial para reintentar al volver la conexión
