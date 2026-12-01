import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { buildEnvironment, projectRoot } from '../../../scripts/quality/smoke-app-build.mjs';

const require = createRequire(import.meta.url);
const fixture = fileURLToPath(new URL('./electron.cjs', import.meta.url));

export async function launchProjectFixture(name) {
  if (!['project-creation', 'project-resources', 'floating-chat', 'task-board'].includes(name)) {
    throw new Error('Vista de prueba desconocida.');
  }
  const root = join(projectRoot, 'test', 'manual', name);
  const outDir = await mkdtemp(join(tmpdir(), `soflia-${name}-build-`));
  await build({
    root,
    configFile: false,
    envDir: false,
    publicDir: join(projectRoot, 'public'),
    base: './',
    plugins: [react()],
    css: { postcss: projectRoot },
    build: { outDir, emptyOutDir: false },
  });
  const target = pathToFileURL(join(outDir, 'index.html'));
  const child = spawn(require('electron'), ['--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', fixture], {
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    env: { ...buildEnvironment(process.env), PROJECT_PANEL_PREVIEW_URL: target.href },
  });
  let browser;
  const close = async () => {
    child.kill();
    await browser?.close();
  };
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let output = '';
      const timeout = setTimeout(() => reject(new Error('Electron no publicó el puerto de prueba.')), 30000);
      child.once('error', error => { clearTimeout(timeout); reject(error); });
      child.once('exit', code => { clearTimeout(timeout); reject(new Error(`Electron terminó durante el arranque (${code}).`)); });
      child.stderr.on('data', chunk => {
        output = (output + chunk).slice(-4096);
        const match = output.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+)/);
        if (match) { clearTimeout(timeout); resolve(match[1]); }
      });
    });
    browser = await chromium.connectOverCDP(endpoint, { timeout: 20000 });
    const context = browser.contexts()[0];
    const page = context.pages()[0] ?? await context.waitForEvent('page', { timeout: 15000 });
    return {
      page,
      windowCount: () => context.pages().length,
      resize: (width, height, zoom = 1) => new Promise((resolve, reject) => {
        child.send({ type: 'resize', width, height, zoom }, error => error ? reject(error) : resolve());
      }),
      async capture(file, rectangle) {
        const png = await new Promise((resolve, reject) => {
          const finish = (error, value) => {
            clearTimeout(timeout);
            child.off('message', receive);
            child.off('exit', exited);
            if (error) reject(error); else resolve(value);
          };
          const receive = message => finish(message.error && new Error(message.error), message.png);
          const exited = () => finish(new Error('Electron terminó antes de devolver la captura.'));
          const timeout = setTimeout(() => finish(new Error('Se agotó el plazo de la captura de prueba.')), 15000);
          child.once('message', receive);
          child.once('exit', exited);
          child.send({ type: 'capture', rectangle }, error => { if (error) finish(error); });
        });
        await writeFile(file, Buffer.from(png, 'base64'));
      },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
