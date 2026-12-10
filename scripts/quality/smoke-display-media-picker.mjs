/* global document, window, location, getComputedStyle, HTMLMediaElement */
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build, createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { _electron } from 'playwright-core';

// Ejecuta solo el selector y un solicitante local. No arranca Hub ni carga .env.
const root = process.cwd();
const directory = await mkdtemp(path.join(tmpdir(), 'pulse-share-smoke-'));
const require = createRequire(import.meta.url);
const bundle = (entry, name) => build({ configFile: false, envFile: false, root, logLevel: 'error', build: {
  outDir: path.join(directory, 'dist-electron'), emptyOutDir: false, minify: false,
  lib: { entry: path.isAbsolute(entry) ? entry : path.join(root, entry), formats: ['cjs'], fileName: () => name },
  rolldownOptions: { external: ['electron', /^node:/] },
} });
const entry = path.join(directory, 'entry.ts');
await writeFile(entry, `export { configureMainDisplayMedia } from ${JSON.stringify(path.join(root, 'electron/main/display-media.ts').replaceAll('\\', '/'))};
export { setDisplayMediaTabProvider } from ${JSON.stringify(path.join(root, 'electron/integrated-browser/display-media-picker.ts').replaceAll('\\', '/'))};
export { setAuthState } from ${JSON.stringify(path.join(root, 'electron/main/auth-state.ts').replaceAll('\\', '/'))};`);
await bundle(entry, 'picker.cjs');
await bundle('electron/preload.ts', 'preload.js');
const sdkFixture = {
  name: 'zoom-local-de-prueba',
  enforce: 'pre',
  resolveId(id, importer) {
    if (id === './video-client' && importer?.split('?')[0].replaceAll('\\', '/').endsWith('/packages/zoom-runtime/video-runtime.ts')) return '\0zoom-local-de-prueba';
  },
  load(id) {
    if (id !== '\0zoom-local-de-prueba') return;
    return `
export const VideoQuality = { Video_360P: 2 };
export const ZoomVideo = { createClient: () => ({
  init() {}, join() {}, leave() {}, on() {},
  getAllUser: () => [{ userId: 1, isHost: true, bVideoOn: true, displayName: 'Instructor de prueba' }],
  getCurrentUserInfo: () => ({ userId: 1, isHost: true, bVideoOn: true }),
  getSubsessionClient: () => ({ getCurrentSubsession: () => ({ userStatus: 'main session' }) }),
  getRecordingClient: () => ({ getCloudRecordingStatus: () => 'Recording' }),
  getMediaStream: () => ({
    isStartShareScreenWithVideoElement: () => false,
    async startShareScreen() { window.qaShare = await navigator.mediaDevices.getDisplayMedia({ video: true }); },
    stopShareScreen() {},
    attachVideo() { return document.createElement('video-player'); },
  }),
}), destroyClient() {} };`;
  },
};
const server = await createServer({ configFile: false, envFile: false, root, resolve: { dedupe: ['react', 'react-dom'] }, plugins: [react(), sdkFixture], logLevel: 'error', server: { host: '127.0.0.1', port: 0, fs: { allow: [root, directory] } } });
await server.listen();
const devUrl = server.resolvedUrls.local[0];
await writeFile(path.join(directory, 'main.cjs'), `
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const http = require('node:http');
const { configureMainDisplayMedia, setDisplayMediaTabProvider, setAuthState } = require('./dist-electron/picker.cjs');
app.setPath('userData', ${JSON.stringify(path.join(directory, 'profile'))});
let parent;
app.whenReady().then(async () => {
 setAuthState({authenticated:true,userId:'prueba-local'});
 parent = new BrowserWindow({show:true,title:'Ventana de prueba Pulse',width:720,height:400,webPreferences:{preload:path.join(__dirname,'dist-electron/preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
 setDisplayMediaTabProvider(parent,()=>[{id:'prueba',name:'Página local de prueba',documentToken:'prueba',contents:parent.webContents}]);
 configureMainDisplayMedia(parent);
 const server=http.createServer((_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="es"><body><button id="share">Presentar</button><script>document.querySelector("button").onclick=()=>{window.result="pending";navigator.mediaDevices.getDisplayMedia({video:true,audio:false}).then(stream=>{const track=stream.getVideoTracks()[0];window.result={kind:track.kind,width:track.getSettings().width};stream.getTracks().forEach(t=>t.stop())}).catch(e=>{window.result={error:e.name}})};</script></body></html>')});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 app.on('before-quit',()=>server.close());
 await parent.loadURL('http://127.0.0.1:'+server.address().port);
}).catch(error=>{console.error('[QA local] No se pudo abrir la ventana de prueba:',error.message);app.exit(1);});
`);
let electron;
try {
  const env = {};
  for (const key of ['SystemRoot', 'WINDIR', 'ComSpec', 'PATH', 'TEMP', 'TMP', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA']) if (process.env[key]) env[key] = process.env[key];
  env.VITE_DEV_SERVER_URL = devUrl;
  electron = await _electron.launch({ executablePath: require('electron'), args: [path.join(directory, 'main.cjs')], env, timeout: 60_000 });
  const parent = await electron.firstWindow();
  console.log('[QA local] Ventana de prueba abierta.');
  parent.on('pageerror', (error) => console.error('[QA local] ' + error.message));
  parent.on('console', (message) => { if (message.type() === 'error') console.error('[QA local] ' + message.text()); });
  parent.on('response', (response) => { if (response.status() >= 400 && response.url().startsWith(devUrl)) console.error(`[QA local] HTTP ${response.status()} ${new URL(response.url()).pathname}`); });
  await parent.locator('#share').waitFor();
  const opening = electron.waitForEvent('window');
  await parent.locator('#share').click();
  const picker = await opening;
  const cards = picker.locator('.share-card'); await cards.first().waitFor({ timeout: 30_000 });
  assert.equal(await picker.evaluate(() => Object.keys(window.displayMediaPicker).sort().join(',')), 'cancel,list,select');
  assert.equal(await picker.evaluate(() => typeof window.ipcRenderer), 'undefined');
  assert.equal(await picker.getByRole('button', { name: 'Compartir', exact: true }).isDisabled(), true);
  await picker.locator('.share-thumbnail > img').first().waitFor();
  await cards.first().click();
  const screenshot = path.join(directory, 'selector-real.png');
  await picker.screenshot({ path: screenshot });
  await picker.getByRole('button', { name: 'Compartir', exact: true }).click();
  await parent.waitForFunction(() => window.result && window.result !== 'pending');
  const result = await parent.evaluate(() => window.result);
  assert.equal(result.kind, 'video'); assert.ok(result.width > 0);
  console.log('[QA local] Captura de pantalla comprobada.');
  const windowOpening = electron.waitForEvent('window');
  await parent.locator('#share').click();
  const windowPicker = await windowOpening;
  await windowPicker.getByRole('tab', { name: /Ventanas/ }).click();
  await windowPicker.getByRole('button', { name: /Ventana de prueba Pulse/ }).click();
  await windowPicker.getByRole('button', { name: 'Compartir', exact: true }).click();
  await parent.waitForFunction(() => window.result && window.result !== 'pending');
  assert.equal((await parent.evaluate(() => window.result)).kind, 'video');
  console.log('[QA local] Captura de ventana comprobada.');
  const tabOpening = electron.waitForEvent('window');
  await parent.locator('#share').click();
  const tabPicker = await tabOpening;
  await tabPicker.getByRole('tab', { name: /Pestañas/ }).click();
  await tabPicker.getByRole('button', { name: /Página local de prueba/ }).click();
  await tabPicker.getByRole('button', { name: 'Compartir', exact: true }).click();
  await parent.waitForFunction(() => window.result && window.result !== 'pending');
  assert.equal((await parent.evaluate(() => window.result)).kind, 'video');
  console.log('[QA local] Captura de pestaña comprobada.');
  await electron.evaluate(({ nativeTheme }) => { nativeTheme.themeSource = 'dark'; });
  const reopening = electron.waitForEvent('window');
  await parent.locator('#share').click();
  const cancelPicker = await reopening;
  await cancelPicker.locator('.share-card').first().waitFor();
  await (await electron.browserWindow(cancelPicker)).evaluate((window) => window.setSize(760, 560));
  assert.equal(await cancelPicker.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await cancelPicker.screenshot({ path: path.join(directory, 'selector-oscuro.png') });
  await cancelPicker.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await parent.waitForFunction(() => window.result && window.result !== 'pending');
  assert.ok(['NotAllowedError', 'AbortError'].includes((await parent.evaluate(() => window.result)).error));
  const bindingOpening = electron.waitForEvent('window');
  const bindingPending = parent.evaluate(() => window.studioCapture.choose());
  const bindingPicker = await bindingOpening;
  await bindingPicker.getByRole('tab', { name: /Ventanas/ }).click();
  await bindingPicker.getByRole('button', { name: /Ventana de prueba Pulse/ }).click();
  await bindingPicker.getByRole('button', { name: 'Vincular fuente', exact: true }).click();
  const bindingResult = await bindingPending;
  assert.equal(bindingResult.success, true); assert.ok(bindingResult.binding.id);
  assert.notEqual(bindingResult.binding.id.startsWith('window:'), true);
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal((await parent.evaluate((id) => window.studioCapture.activate({ bindingId: id, preview: true }), bindingResult.binding.id)).success, true);
    await parent.locator('#share').click();
    await parent.waitForFunction(() => window.result && window.result !== 'pending');
    assert.equal((await parent.evaluate(() => window.result)).kind, 'video');
    assert.equal(electron.windows().length, 1);
  }
  await parent.evaluate((id) => window.studioCapture.release({ bindingId: id }), bindingResult.binding.id);
  assert.equal((await parent.evaluate((id) => window.studioCapture.activate({ bindingId: id, preview: true }), bindingResult.binding.id)).success, false);
  // QA del flujo real de edición, con captura nativa y sin ningún backend Learning.
  const sourcePath = (file) => JSON.stringify(path.join(root, file).replaceAll('\\', '/'));
  await writeFile(path.join(directory, 'harness.tsx'), `
import React from 'react'; import { createRoot } from 'react-dom/client';
import { InstructorStudio } from ${sourcePath('src/components/learning-live/instructor/InstructorStudio.tsx')};
import { StudioMediaContext } from ${sourcePath('src/components/learning-live/instructor/StudioMediaContext.tsx')};
import { useStudioMedia } from ${sourcePath('src/components/learning-live/instructor/useStudioMedia.ts')};
import ${sourcePath('src/index.css')};
function Local() { const media=useStudioMedia(); return <StudioMediaContext.Provider value={{...media,zoomConnected:false,zoomPending:false,zoomStage:null,zoomMic:false,zoomCamera:false,zoomSharing:false,connectZoom:()=>{},stopZoomShare:()=>{},muteZoom:()=>{}}}><InstructorStudio onBack={()=>{}} onClose={()=>{}} /></StudioMediaContext.Provider>; }
createRoot(document.getElementById('root')).render(<Local />);
`);
  await writeFile(path.join(directory, 'harness.html'), '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Escenas locales · QA</title></head><body><div id="root"></div><script type="module" src="./harness.tsx"></script></body></html>');
  await (await electron.browserWindow(parent)).evaluate((window) => window.setSize(1360, 900));
  await parent.goto(`${devUrl}@fs/${directory.replaceAll('\\', '/')}/harness.html`);
  await parent.getByRole('button', { name: 'Nueva escena' }).click();
  await parent.getByRole('textbox', { name: 'Nombre de la escena' }).fill('Presentación');
  await parent.getByRole('combobox', { name: 'Contenido de la escena' }).click();
  await parent.getByRole('option', { name: 'Pantalla, ventana o pestaña' }).click();
  assert.equal(await parent.getByRole('button', { name: 'Guardar escena' }).isDisabled(), true);
  const sceneOpening = electron.waitForEvent('window');
  await parent.getByRole('button', { name: 'Vincular fuente', exact: true }).click();
  const scenePicker = await sceneOpening;
  await scenePicker.locator('.share-thumbnail > img').first().waitFor();
  await scenePicker.locator('.share-card').first().click();
  await scenePicker.getByRole('button', { name: 'Vincular fuente', exact: true }).click();
  await parent.getByRole('img', { name: /Fuente ligada/ }).waitFor();
  await parent.getByRole('dialog').screenshot({ path: path.join(directory, 'editor-ligado.png') });
  await parent.getByRole('button', { name: 'Guardar escena' }).click();
  await parent.getByRole('button', { name: 'Mostrar escena Presentación' }).waitFor();
  await parent.getByRole('button', { name: 'Compartir pantalla', exact: true }).click();
  await parent.getByRole('button', { name: 'Dejar de compartir pantalla' }).waitFor();
  await parent.getByRole('button', { name: 'Dejar de compartir pantalla' }).click();
  await parent.getByRole('button', { name: 'Compartir pantalla', exact: true }).click();
  await parent.getByRole('button', { name: 'Dejar de compartir pantalla' }).waitFor();
  assert.equal(electron.windows().length, 1);
  const preview = parent.getByLabel('Pantalla compartida local', { exact: true });
  await parent.waitForFunction(() => { const video = document.querySelector('video[aria-label="Pantalla compartida local"]'); return video && video.readyState >= 2 && video.videoWidth > 0; });
  const track = await preview.evaluateHandle(video => video.srcObject.getVideoTracks()[0]);
  await parent.screenshot({ path: path.join(directory, 'escena-ligada.png') });
  await parent.getByRole('button', { name: 'Quitar escena Presentación' }).click();
  const sceneList = parent.getByRole('group', { name: 'Seleccionar escena' });
  await sceneList.getByRole('article').first().waitFor({ state: 'detached' });
  await preview.waitFor({ state: 'detached' });
  assert.equal(await track.evaluate(videoTrack => videoTrack.readyState), 'ended');
  await track.dispose();
  // Adaptador real con proveedor de prueba y una ventana nativa de color cambiante.
  await writeFile(path.join(directory, 'fuente.html'), '<!doctype html><title>Fuente animada de prueba</title><body style="background:rgb(255,0,0)"></body>');
  await writeFile(path.join(directory, 'llamada.html'), `<!doctype html><title>Llamada de prueba</title>
<button id="iniciar">Iniciar captura</button><iframe style="width:800px;height:560px" allow="display-capture; autoplay"></iframe>
<script src="./llamada.js"></script>`);
  await writeFile(path.join(directory, 'llamada.js'), `
const frame = document.querySelector('iframe');
const send = (type, detail) => frame.contentWindow.postMessage({ source: 'soflia-studio', nonce: 'captura-local', presentation: 'instructor', type, detail }, location.origin);
window.addEventListener('message', (event) => {
  if (event.source === frame.contentWindow && event.data?.type === 'ready') send('join', {
    provider: 'zoom-video', sessionName: 'prueba', token: 'prueba', userName: 'Instructor', password: '123456', recording_required: true
  });
});
document.querySelector('#iniciar').onclick = () => send('start-share');
frame.src = '/packages/zoom-runtime/index.html#captura-local';`);
  const localUrl = `${devUrl}@fs/${directory.replaceAll('\\', '/')}/`;
  const sourceOpening = electron.waitForEvent('window');
  await electron.evaluate(({ BrowserWindow }, url) => {
    const source = new BrowserWindow({ width: 320, height: 240, x: 0, y: 0, show: true });
    void source.loadURL(url);
  }, `${localUrl}fuente.html`);
  const sourceWindow = await sourceOpening;
  await sourceWindow.waitForLoadState();
  await parent.goto(`${localUrl}llamada.html`);
  const call = parent.frameLocator('iframe');
  async function callCommand(type, detail) {
    await parent.evaluate(({ type, detail }) => {
      document.querySelector('iframe').contentWindow.postMessage({ source: 'soflia-studio', nonce: 'captura-local', type, detail }, location.origin);
    }, { type, detail });
  }
  await call.locator('.video-tile').waitFor();
  const callFrame = parent.frames().find((frame) => frame.url().includes('/packages/zoom-runtime/index.html'));
  await callCommand('set-view', 'combined');
  const shareOpening = electron.waitForEvent('window');
  await parent.locator('#iniciar').click();
  const sharePicker = await shareOpening;
  await sharePicker.getByRole('tab', { name: /Ventanas/ }).click();
  await sharePicker.getByRole('button', { name: /Fuente animada de prueba/ }).click();
  await sharePicker.getByRole('button', { name: 'Compartir', exact: true }).click();
  const live = call.getByLabel('Vista en vivo de la pantalla compartida');
  await live.waitFor();
  const camera = call.locator('.video-grid');
  assert.equal(await camera.evaluate((grid) => getComputedStyle(grid).position), 'absolute');
  assert.ok(await camera.evaluate((grid) => grid.clientWidth < grid.parentElement.clientWidth / 2));
  async function color(channel) {
    await callFrame.waitForFunction((channel) => {
      const video = document.querySelector('.share-preview');
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false;
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      context.drawImage(video, Math.floor(video.videoWidth / 2), Math.floor(video.videoHeight / 2), 1, 1, 0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).every((value, index) => index === channel ? value > 180 : value < 60);
    }, channel);
  }
  await color(0);
  const captureId = await live.evaluate((video) => video.srcObject.getVideoTracks()[0].id);
  await sourceWindow.evaluate(() => { document.body.style.background = 'rgb(0,255,0)'; });
  await color(1);
  await callCommand('set-view', 'screen'); await camera.waitFor({ state: 'hidden' });
  await sourceWindow.evaluate(() => { document.body.style.background = 'rgb(0,0,255)'; });
  await color(2);
  assert.equal(await live.evaluate((video) => video.srcObject.getVideoTracks()[0].id), captureId);
  assert.equal(await callFrame.evaluate(() => window.qaShare === document.querySelector('.share-preview').srcObject), true);
  await callCommand('set-view', 'camera'); await live.waitFor({ state: 'hidden' });
  await camera.waitFor();
  assert.equal(await camera.evaluate((grid) => grid.clientWidth), await call.locator('#meeting').evaluate((meeting) => meeting.clientWidth));
  await callCommand('set-view', 'combined'); await live.waitFor();
  await callCommand('stop-share'); await live.waitFor({ state: 'hidden' });
  assert.equal(await live.evaluate((video) => video.srcObject), null);
  assert.equal(await callFrame.evaluate(() => window.qaShare.getVideoTracks()[0].readyState), 'ended');
  console.log('Vista combinada en Electron: video nativo rojo, verde y azul en la misma pista, cámara en la esquina, modos y cierre correctos.');
  console.log('Smoke nativo: miniaturas, pantalla/ventana/pestaña, vínculo reutilizado sin selector, liberación, tema oscuro y cancelación correctos.');
  console.log('Editor nativo: escena local con fuente real, compartir, detener/retomar sin selector y quitar correctos.');
  console.log('Vista local: ' + screenshot);
} catch (error) {
  const page = electron?.windows()[0];
  if (page) await page.screenshot({ path: path.join(directory, 'qa-error.png') }).catch(() => {});
  console.error('Diagnóstico local: ' + directory);
  throw error;
} finally { await electron?.close(); await server.close(); }
