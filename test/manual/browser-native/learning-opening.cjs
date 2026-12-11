// Perfil temporal, referencias sintéticas y tráfico exclusivamente loopback.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const [sandbox, expectedVersion, phase] = process.argv.slice(2);
if (!sandbox || !path.isAbsolute(sandbox) || !path.basename(sandbox).startsWith('pulse-browser-smoke-')
  || phase !== 'learning-opening' || process.versions.electron !== expectedVersion) {
  console.error('[Smoke] Parámetros o runtime inválidos.'); app.exit(1);
}
const { academySessionNavigation } = require(path.join(sandbox, 'compiled/learning-session-navigation.js'));
for (const name of ['userData', 'sessionData', 'downloads', 'logs', 'crashDumps']) {
  const directory = path.join(sandbox, name);
  fs.mkdirSync(directory, { recursive: true }); app.setPath(name, directory);
}
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
let server, window;
const checks = [], events = [];
function finish(error) {
  fs.writeFileSync(path.join(sandbox, `${phase}.json`), JSON.stringify({
    status: error ? 'failed' : 'passed', electron: process.versions.electron, checks, events,
    // La integración del servicio completo se comprueba en Vitest; aquí se verifica el contrato nativo.
    limitations: [], scope: 'Eventos nativos y parser real; no app completa, instalador ni SSO remoto', error: error?.message,
  }, null, 2));
  if (error) console.error('[Smoke]', error);
  window?.destroy(); server?.closeAllConnections(); server?.close(); app.exit(error ? 1 : 0);
}
process.on('uncaughtException', finish); process.on('unhandledRejection', finish);
setTimeout(() => finish(new Error('Tiempo agotado en apertura nativa.')), 30_000).unref();
app.whenReady().then(async () => {
  const reference = { organization_slug: 'qa-local', session_id: '00000000-0000-4000-8000-000000000031' };
  const target = `soflia://learning-session?organization_slug=${reference.organization_slug}&session_id=${reference.session_id}`;
  server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(`<html><body><a id="native" href="${target}">Abrir Hub</a>
      <a id="popup" target="_blank" href="${target}">Ventana</a>
      ${request.url === '/' ? '<iframe src="/frame"></iframe>' : ''}</body></html>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const isolated = session.fromPartition('opening-local');
  isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  isolated.setPermissionCheckHandler(() => false);
  isolated.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => callback({ cancel: !details.url.startsWith(`${base}/`) }));
  window = new BrowserWindow({ show: false, webPreferences: { session: isolated, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const contents = window.webContents;
  let count = 0, popups = 0;
  contents.on('will-navigate', event => {
    events.push({ name: 'will-navigate', isMainFrame: event.isMainFrame, sameInitiator: event.initiator === contents.mainFrame });
    event.preventDefault();
    if (event.isMainFrame && event.initiator === contents.mainFrame) {
      assert.deepEqual(academySessionNavigation(event.url, contents.getURL(), base), reference); count++;
    }
  });
  contents.on('will-frame-navigate', event => {
    if (!event.isMainFrame && event.url.startsWith('soflia:')) { event.preventDefault(); events.push({ name: 'blocked-subframe' }); }
  });
  contents.setWindowOpenHandler(details => {
    assert.equal(details.referrer.url, `${base}/`);
    assert.deepEqual(academySessionNavigation(details.url, contents.getURL(), base), reference);
    popups++; return { action: 'deny' };
  });
  await contents.loadURL(`${base}/`);
  await contents.executeJavaScript("document.getElementById('native').click()", true);
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.equal(count, 1); assert.equal(contents.getURL(), `${base}/`);
  checks.push('Documento principal: initiator nativo, navegación cancelada y referencia exacta');
  await contents.executeJavaScript("document.getElementById('popup').click()", true);
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.equal(popups, 1); checks.push('Ventana nueva: referrer nativo y ventana denegada');
  await contents.executeJavaScript("document.querySelector('iframe').contentDocument.getElementById('native').click()", true);
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.equal(count, 1); assert.ok(events.some(event => event.name === 'blocked-subframe'));
  checks.push('Subframe: cancelado sin derivar aula'); finish();
});
