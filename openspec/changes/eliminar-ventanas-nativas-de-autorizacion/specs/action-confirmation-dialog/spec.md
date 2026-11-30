## MODIFIED Requirements

### Requirement: Modalidad y foco de revisión
La revisión SHALL insertarse junto al compositor con un nombre asociado a su
título. La revisión toma el foco inicial en Cancelar o en su título cuando
requiere desplazamiento. El resto de la aplicación sigue disponible. Al
retirar la revisión se restaura el foco si el usuario seguía en ella.

#### Scenario: Revisión del chat
- **WHEN** se solicita una decisión desde el chat
- **THEN** una sección accesible junto al compositor ofrece las acciones sin abrir una ventana superpuesta

### Requirement: Cancelación y aprobación explícitas
Escape dentro de la sección y Cancelar MUST solicitar rechazo. Los demás controles
del chat mantienen su comportamiento. Una aprobación se comunica sólo al
accionar su botón y la opción permanente se ofrece cuando el servicio la admite.

#### Scenario: Interacción con la pantalla
- **WHEN** el usuario sigue consultando el chat mientras hay una revisión pendiente
- **THEN** la revisión sigue pendiente hasta una decisión explícita o su cancelación
