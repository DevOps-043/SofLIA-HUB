## Contexto

El usuario vuelve habitualmente al mismo perfil de Windows y quiere conservar su acceso durante el uso regular. La política tiene alcance local por perfil de la aplicación. SOFIA y Lia conservan sus validaciones remotas y sus permisos existentes.

## Diseño

Main conserva la última actividad en el directorio de perfil. Registra teclado y ratón del Hub o del Orbe cuando la ventana está enfocada y comprueba el plazo con reloj de pared antes de habilitar una sesión o procesar actividad. El renderer consulta el estado de caducidad antes de inicializar Supabase y retira las credenciales locales caducadas. El cierre local por inactividad cierra el gate y retira las copias nativas de SOFIA, Lia y Project Hub.

La ventana del Hub es la encargada de renovar SOFIA cuando está creada, incluso si está oculta. Main verifica y usa la sesión publicada por el Hub. La coordinación entre ventanas del mismo origen usa Web Locks. El arranque en segundo plano y el modo legado conservan la restauración inicial nativa antes de crear el Hub.

Una sesión anterior a la política obtiene su primera marca al restaurarse correctamente. El rollback consiste en revertir el cambio de código. El archivo de actividad puede quedar en el perfil y la versión anterior lo ignora.
