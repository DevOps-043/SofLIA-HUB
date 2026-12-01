import { defineConfig, loadEnv, type InlineConfig } from "vite";
import path from "node:path";
import electron from "vite-plugin-electron/simple";
import electronRenderer from "vite-plugin-electron-renderer";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };
import { createDevMainExternals, createElectronExternals, onElectronRollupWarning } from "./config/vite/electron-build.mjs";
import { watchElectronInDevelopment } from "./config/vite/dev-electron-watch.mjs";
import { createMainProcessEnvDefines, createPublicEnvDefines, createPreloadEnvDefines } from "./config/vite/env-defines.mjs";
import { zoomVideoAssets } from './config/vite/zoom-video-assets.mjs';

const OPTIMIZE_DEP_EXCLUDES = [
  "mammoth",
  "pptxgenjs",
  "archiver",
  "better-sqlite3",
  "sharp",
  "exceljs",
  "docx",
];

// Anclar al checkout actual: un checkout dentro de .worktrees o tmp también
// debe recibir HMR; sólo se ignoran sus propios directorios generados.
const GENERATED_WATCH_IGNORES = ['.worktrees', 'python-runtime', 'media-runtime', 'release', 'coverage', 'tmp']
  .map(directory => `${path.resolve(import.meta.dirname, directory).replaceAll('\\', '/')}/**`);

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv("audiovisual", process.cwd(), "VITE_"), ...loadEnv(mode, process.cwd(), "VITE_") };
  // Las credenciales ElevenLabs solo se incrustan en el bundle main. No usan
  // el prefijo VITE_ y por tanto no forman parte de import.meta.env ni del
  // renderer/preload.
  const elevenLabsEnv = loadEnv(mode, process.cwd(), "ELEVENLABS_");
  const mainProcessEnvDefines = createMainProcessEnvDefines({ ...env, ...elevenLabsEnv });
  const preloadEnvDefines = createPreloadEnvDefines(env);
  const dev = command === 'serve';
  const main: InlineConfig = {
    define: mainProcessEnvDefines,
    build: {
      reportCompressedSize: !dev,
      lib: { entry: 'electron/main.ts', formats: ['cjs'], fileName: () => '[name].js' },
      rolldownOptions: {
        platform: 'node',
        external: dev ? createDevMainExternals(pkg.dependencies) : createElectronExternals(pkg.dependencies),
        // Evita referencias CJS entre fragmentos tras reconstruir main en desarrollo.
        output: dev ? { codeSplitting: false } : undefined,
        onwarn: onElectronRollupWarning,
      },
    },
  };
  const preload: InlineConfig = {
    define: preloadEnvDefines,
    build: {
      reportCompressedSize: !dev,
      rolldownOptions: { external: createElectronExternals(pkg.dependencies), onwarn: onElectronRollupWarning },
    },
  };
  const preloadEntry = path.join(import.meta.dirname, 'electron/preload.ts');
  const electronPlugins = dev ? [electronRenderer(), watchElectronInDevelopment(main, {
    ...preload,
    build: {
      ...preload.build,
      lib: { entry: preloadEntry, formats: ['cjs'], fileName: () => 'preload.js' },
      rolldownOptions: { ...preload.build?.rolldownOptions, platform: 'node', output: { codeSplitting: false } },
    },
  })] : electron({ main: { entry: 'electron/main.ts', vite: main }, preload: { input: preloadEntry, vite: preload }, renderer: {} });

  return {
    // Publicación explícita: OpenAI sólo se incrusta en main, nunca en renderer/preload.
    envPrefix: [],
    define: createPublicEnvDefines(env),
    server: {
      // La vista previa se ejecuta en un iframe sandbox sin same-origin. En
      // desarrollo su origen es opaco (`null`). Los modulos de Vite tambien
      // los consume el renderer en `localhost`; una cabecera fija se almacena
      // en cache con el origen equivocado y deja el iframe en blanco. Estos
      // son assets publicos de desarrollo, asi que `*` cubre ambos origenes
      // sin habilitar credenciales ni alterar el runtime de produccion.
      headers: {
        "Access-Control-Allow-Origin": "*",
        // Electron reutiliza la sesion entre reinicios. Sin esta cabecera
        // puede conservar un modulo con una respuesta CORS antigua y dejar
        // en blanco la vista previa incluso despues de corregir el servidor.
        "Cache-Control": "no-store",
      },
      cors: true,
      warmup: {
        clientFiles: ["./src/main.tsx", "./src/index.css"],
      },
      watch: {
        // Las capturas HAR se escriben por streaming y Windows las mantiene
        // bloqueadas. Chokidar intentaba observarlas y derribaba `npm run dev`
        // con EBUSY justo despues de reproducir una llamada de Meet.
        ignored: ["**/dist/**", "**/dist-electron/**", "**/*.har", "**/mailsoflia*.google.com",
          ...GENERATED_WATCH_IGNORES],
      },
    },
    preview: {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
      cors: true,
    },
    optimizeDeps: {
      exclude: OPTIMIZE_DEP_EXCLUDES,
    },
    plugins: [
      zoomVideoAssets(),
      react(),
      electronPlugins,
    ],
  };
});
