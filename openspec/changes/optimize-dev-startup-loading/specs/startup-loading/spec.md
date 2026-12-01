## ADDED Requirements

### Requirement: Carga completa concurrente
El bootstrap SHALL solicitar concurrentemente los módulos de servicios y esperar el conjunto antes de construir servicios y registrar sus canales.

#### Scenario: Variables consultadas durante import
- **WHEN** empieza a cargar los módulos dinámicos
- **THEN** la configuración del entorno ya se ejecutó y no depende del orden entre módulos

#### Scenario: Import lento
- **WHEN** un módulo sigue pendiente
- **THEN** los demás imports ya han comenzado y el loader todavía no publica módulos parciales

#### Scenario: Import fallido
- **WHEN** falla un import
- **THEN** la carga rechaza el error y no continúa la construcción de servicios

### Requirement: Diagnóstico del arranque
El sistema SHALL registrar entrada main, carga, entorno y construcción con milisegundos desde el origen del proceso, sin secretos.

#### Scenario: Evaluación estática costosa
- **WHEN** main termina de evaluar sus imports
- **THEN** el primer hito incluye ese tiempo y los hitos siguientes permiten distinguir las fases

### Requirement: Acceso sin espera fija
El renderer SHALL mostrar el acceso cuando se confirme que no hay sesión, iniciando la transición del logotipo y conservando el sonido de arranque.

#### Scenario: Arranque sin sesión
- **WHEN** la restauración determina que no hay usuario
- **THEN** comienza la salida del intro sin esperar los 4200 ms y el espacio de trabajo no necesita cargarse para mostrar el formulario

#### Scenario: Sesión restaurada o aún pendiente
- **WHEN** hay una sesión restaurada o la restauración continúa
- **THEN** el intro conserva su espera visual original y su límite de gracia, y una vez en salida no vuelve a tapar el acceso

### Requirement: Trabajo accesorio del build
El modo desarrollo SHALL omitir calcular tamaños gzip de main/preload y conservar funciones y recarga de fuentes.

#### Scenario: Build de producción
- **WHEN** se ejecuta vite build
- **THEN** el cálculo de tamaños comprimidos sigue habilitado

### Requirement: Reinicios de desarrollo sin duplicación
Dentro de una misma instancia del servidor, el sistema SHALL reiniciar Electron sólo ante cambios de código o assets main escritos, serializar esos arranques y conservar la recarga de preload.

#### Scenario: Rebuild idéntico durante arranque
- **WHEN** el watcher vuelve a emitir el mismo contenido
- **THEN** no se interrumpe ni se repite el arranque ya solicitado

#### Scenario: Cambios reales
- **WHEN** cambia código o un asset emitido
- **THEN** se solicita otro arranque después del anterior sin solaparse

#### Scenario: Fallo de arranque
- **WHEN** falla iniciar Electron
- **THEN** el fallo se entrega al caller y un intento posterior con el mismo contenido sigue permitido

#### Scenario: Cambio del preload
- **WHEN** cambia sólo el preload con main ya iniciado
- **THEN** se recarga el renderer sin reiniciar el proceso main idéntico

#### Scenario: Cambio de configuración de Vite
- **WHEN** Vite reemplaza el servidor de desarrollo
- **THEN** el servidor anterior cierra sus watchers y su proceso Electron antes de que el nuevo servidor publique main o preload

### Requirement: Reutilización del SDK de WhatsApp en desarrollo
El build de main durante desarrollo SHALL resolver Baileys desde la instalación local. El runtime SHALL importar el paquete de forma asíncrona únicamente cuando la función correspondiente lo necesita.

#### Scenario: Compilación de desarrollo
- **WHEN** Vite compila main en modo serve
- **THEN** el bundle conserva el import dinámico de Baileys y omite compilar el SDK y su grafo

#### Scenario: Conexión cancelada durante la carga
- **WHEN** se revoca un intento mientras se resuelve Baileys
- **THEN** ese intento no genera un socket al concluir el import

#### Scenario: Compilación de producción
- **WHEN** Vite compila main en modo build
- **THEN** se mantiene el empaquetado de Baileys en el runtime diferido
