## ADDED Requirements

### Requirement: Motor básico incluido
El instalador MUST contener Python privado, sus dependencias de reconocimiento,
sidecars y el modelo español pequeño verificado. El primer dictado MUST NOT
requerir pip, Python del sistema ni descarga del modelo básico.

#### Scenario: Equipo sin herramientas de desarrollo
- **WHEN** se instala SofLIA y se autoriza el primer dictado
- **THEN** el motor básico está disponible sin comandos de instalación

### Requirement: Firma de publicación
La publicación Windows MUST exigir identidad de firma, Authenticode válido para
cada binario PE y firma del editor esperado para ejecutables propios. MUST NOT
publicar si falta configuración, hay firma inválida o artefactos no verificados,
salvo la excepción autorizada y limitada a Windows 1.0.0.

#### Scenario: Excepción de publicación para 1.0.0
- **WHEN** se inicia el workflow con la opción manual o la etiqueta de origen de la excepción y el manifiesto declara Windows 1.0.0
- **THEN** se generan instaladores de distribución sin firma, el build verifica el SHA-256 de los recursos de voz empaquetados y main verifica la misma huella antes de usar el motor incluido.
- **AND** el motor se usa desde los recursos instalados y no se ofrece reparación automática en ese paquete.
- **AND** un archivo alterado, ausente o ajeno al inventario de voz se rechaza antes de lanzar el motor.

#### Scenario: Firma ausente
- **WHEN** el build de publicación normal carece de identidad o deja un PE sin firma válida
- **THEN** falla antes de subir instaladores

#### Scenario: Verificación local del empaquetado
- **WHEN** se ejecuta la prueba aislada del instalador Windows
- **THEN** prepara el mismo modelo básico verificado, valida los recursos en el paquete y genera artefactos de prueba sin firma. Los artefactos se inspeccionan sin ejecutarlos y el modo de prueba queda fuera de la distribución

### Requirement: Reparación confiable
La reparación Windows MUST verificar firma y editor del contenedor antes de
ejecutarlo y MUST extraer en un directorio de perfil sin escapar ni seguir enlaces.
MUST NOT reconstruir Python con pip en el equipo del usuario.

#### Scenario: Contenedor alterado o editor distinto
- **WHEN** la firma del reparador no es válida o no corresponde al editor configurado
- **THEN** no se ejecuta ni instala su contenido

#### Scenario: Instalación incompleta
- **WHEN** faltan recursos del motor y el reparador firmado está disponible
- **THEN** se restaura el motor en el perfil y se comprueba antes de usarlo
