# Identidad de SofLIA Hub

Estado vigente. El nudo de vidrio azul y turquesa identifica la aplicación. Los avatares de LIA y los logotipos que cargan las organizaciones mantienen su propia identidad.

## Recurso compartido

[Icono.png](../../public/assets/Icono.png) es el original transparente de 1024 px del instalador y los iconos. El generador también produce [hub.png](../../src/assets/hub.png) a 256 px para la carga, el acceso, las barras lateral y de título, las pestañas y el favicon. Vite añade una huella del contenido al nombre compilado para evitar que Electron reutilice el logo anterior. El símbolo que lleva el robot en el casco se conserva en todas sus expresiones, en las miniaturas y en el navegador integrado. Proviene de apps/web/public/evolution-glass.webp en SofLIA Academy. Para reproducirla se recorta la transparencia con Sharp y se ajusta a un cuadrado transparente con fit contain. Con 256 px el resultado debe coincidir con apps/web/public/products/hub.png.

## Actualización y pruebas

1. Sustituir el PNG de origen y ejecutar [node scripts/generate-app-icons.js](../../scripts/generate-app-icons.js). El PNG de distribución lleva margen de seguridad. Windows, la bandeja y el favicon usan ICO con siete tamaños de 16 a 256 px.
2. Ejecutar [node scripts/generate-bitmaps.js](../../scripts/generate-bitmaps.js) para actualizar las imágenes de instalación, desinstalación y DMG. Versionar las salidas junto con el origen.
3. Ejecutar la [prueba de recursos de marca](../../electron/__tests__/application-brand-assets.test.ts) con Vitest y verificar los iconos en ambos temas. La instalación existente necesita una actualización del ejecutable para reflejar los cambios. Conservar el identificador y el canal del actualizador de [Electron Builder](../../electron-builder.json5).
