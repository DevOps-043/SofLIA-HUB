import type { InlineConfig, Plugin } from 'vite';
import { build } from 'vite-plugin-electron';
import { startElectronDevProcess, stopElectronDevProcess } from './dev-electron-process.mjs';
import { createMainProcessRestart } from './dev-main-restart.mjs';

type Watcher = { close: () => Promise<void> };

export function watchElectronInDevelopment(main: InlineConfig, preload: InlineConfig): Plugin {
  return {
    name: 'soflia-electron-dev-watch',
    configureServer(server) {
      const http = server.httpServer;
      if (!http) return;
      const closeServer = server.close.bind(server);
      const watchers: Watcher[] = [];
      let setup: Promise<void> = Promise.resolve();
      let closing: Promise<void> | undefined;
      let pendingStart: Promise<void> = Promise.resolve();
      const ready = new Set<'main' | 'preload'>();
      const reportError = () => server.config.logger.error('No se pudo reconstruir Electron en desarrollo.');

      http.once('listening', () => {
        if (closing) return;
        const address = http.address();
        if (!address || typeof address === 'string') return;
        const host = ['::', '::1', '0.0.0.0', '127.0.0.1'].includes(address.address) ? 'localhost' : address.address;
        const hostname = host.includes(':') ? `[${host}]` : host;
        const origin = `${server.config.server.https ? 'https' : 'http'}://${hostname}:${address.port}`;
        const devServerUrl = new URL(server.config.base, origin).href;
        const restart = createMainProcessRestart(() => startElectronDevProcess(['.', '--no-sandbox'], { devServerUrl }));

        const watch = async (target: 'main' | 'preload', config: InlineConfig) => {
          const watcher = await build({ vite: {
            ...config,
            root: server.config.root,
            mode: server.config.mode,
            envDir: server.config.envDir,
            envPrefix: server.config.envPrefix,
            build: { ...config.build, watch: {}, minify: false },
            plugins: [...(config.plugins ?? []), {
              name: `soflia-electron-${target}-written`,
              async writeBundle() {
                if (closing) return;
                const reload = target === 'preload' && ready.has('preload');
                ready.add(target);
                if (ready.size < 2) return;
                pendingStart = restart.startIfChanged().catch(reportError);
                await pendingStart;
                if (reload && !closing) server.hot.send({ type: 'full-reload' });
              },
            }],
          } });
          if (!('close' in watcher)) throw new Error('Electron debe compilar con un watcher en desarrollo.');
          watchers.push(watcher);
        };
        setup = Promise.allSettled([
          watch('main', { ...main, plugins: [...(main.plugins ?? []), restart.plugin] }),
          watch('preload', preload),
        ]).then(results => { if (results.some(result => result.status === 'rejected')) reportError(); });
      });

      server.close = () => {
        // Vite espera este cierre antes de poner en marcha otro servidor tras cambiar su configuración.
        closing ??= Promise.resolve().then(async () => {
          try {
            await setup;
            const stopped = await Promise.allSettled(watchers.map(watcher => watcher.close()));
            await pendingStart;
            await stopElectronDevProcess();
            if (stopped.some(result => result.status === 'rejected')) throw new Error('No se pudieron detener los watchers de Electron.');
          } finally { await closeServer(); }
        });
        return closing;
      };
    },
  };
}
