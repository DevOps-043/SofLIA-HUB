# Contexto del cambio

- Objetivo: conservar el acceso del escritorio durante el uso regular.
- Usuario: persona con un perfil de aplicación en un dispositivo de confianza.
- Alcance: autenticación del Hub y copias nativas asociadas.
- No objetivos: parámetros de Auth alojado, credenciales de otras aplicaciones y migraciones de datos.
- Restricciones: IPC acotado a metadatos de caducidad y fuentes autorizadas.
- Contratos afectados: arranque, publicación de identidad y almacenamiento local.
- Riesgo y HITL: riesgo medio por coordinación y recuperación de sesión. Cambios locales de código.
- Criterios verificables: reapertura dentro del plazo, límite exacto, red intermitente y actividad real.
- Incertidumbres: configuración de caducidad remota del proyecto SOFIA.
