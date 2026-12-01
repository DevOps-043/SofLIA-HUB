// Sonda del navegador compilado con un catálogo local y un archivo de texto de QA.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, safeStorage } = require('electron');

const [build, evidence] = process.argv.slice(2);
assert.ok(path.isAbsolute(build || '') && path.isAbsolute(evidence || ''), 'Usa el build aislado y una ruta de evidencia absolutos.');
const buildReport = JSON.parse(fs.readFileSync(path.join(build, 'build-report.json'), 'utf8'));
assert.equal(buildReport.exitCode, 0);
assert.equal(buildReport.envFilesCopied, false);

const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'soflia-driver-catalog-'));
const downloads = path.join(sandbox, 'descargas');
fs.mkdirSync(downloads);
app.setPath('userData', sandbox);
app.setPath('sessionData', sandbox);
app.setPath('temp', sandbox);
app.setPath('downloads', downloads);
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');

const supported = 'Windows 11 25H2';
const unsupported = 'Windows 11 24H2';
const filename = 'paquete-qa.txt';
const firstPart = 'Catálogo local de QA\n'.repeat(512);
const lastPart = 'Fin del archivo de prueba.\n';
const payload = firstPart + lastPart;
const catalog = `<!doctype html><html lang="es"><meta charset="utf-8"><title>Catálogo de prueba</title>
  <dialog open aria-label="Catálogo de prueba">
    <label for="version">Versión del sistema</label>
    <select id="version"><option value="">Elige una versión</option>
      <option disabled value="retirada">${unsupported}</option><option value="vigente">${supported}</option>
    </select>
    <p id="result" role="status"></p><a href="/archivo" download="${filename}" hidden>Descargar paquete de prueba</a>
  </dialog>
  <script>document.querySelector('select').addEventListener('change', event => {
    if (event.target.value !== 'vigente') return;
    document.querySelector('#result').textContent = 'Paquete disponible';
    document.querySelector('a').hidden = false;
  });</script></html>`;

let completeDownload;
let downloadRequests = 0;
const server = http.createServer((request, response) => {
  if (request.url === '/catalogo') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(catalog);
  } else if (request.url === '/archivo') {
    downloadRequests += 1;
    response.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': Buffer.byteLength(payload),
    });
    response.write(firstPart);
    completeDownload = () => response.end(lastPart);
  } else {
    response.writeHead(404);
    response.end();
  }
});

async function waitForDownload(browser, state) {
  const deadline = performance.now() + 8000;
  while (performance.now() < deadline) {
    const record = browser.listDownloads().find(item => item.filename === filename);
    if (record?.state === state) return record;
    if (record && !['completed', 'progressing'].includes(record.state)) {
      throw new Error(`La descarga de QA terminó en ${record.state}.`);
    }
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw new Error(`La descarga de QA no llegó a ${state}. Solicitudes al servidor: ${downloadRequests}.`);
}

let browser;
let parent;
const cleanup = () => {
  browser?.detachWindow();
  parent?.destroy();
  server.closeAllConnections();
  server.close();
};
const timeout = setTimeout(() => {
  console.error('La sonda del catálogo agotó su plazo.');
  cleanup();
  app.exit(1);
}, 40000);

app.whenReady().then(async () => {
  const main = fs.readFileSync(path.join(build, 'dist-electron', 'main.js'), 'utf8');
  const chunk = main.match(/integrated-browser-[\w-]+\.js/)?.[0];
  assert.ok(chunk, 'Falta el navegador compilado.');
  const exports = Object.values(require(path.join(build, 'dist-electron', chunk)))
    .flatMap(value => value && typeof value === 'object' ? Object.values(value) : [value]);
  const Service = exports.find(value => typeof value === 'function' && value.prototype?.attachWindow && value.prototype?.clickElement);
  assert.ok(Service, 'Falta el controlador compilado.');

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  parent = new BrowserWindow({ show: false, opacity: 0, focusable: false, skipTaskbar: true, width: 920, height: 720 });
  parent.showInactive();
  browser = new Service();
  browser.attachWindow(parent);
  await browser.open(`${origin}/catalogo`);
  browser.setViewport({ x: 0, y: 0, width: 900, height: 640 });
  browser.getWebContentsForAgent().session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, done) => {
    done({ cancel: new URL(details.url).origin !== origin });
  });
  const tabId = browser.getState().activeTabId;
  const observe = async () => {
    const result = await browser.getObservation(true, undefined, { domOnly: true });
    assert.ok(result.observation?.dom, result.observationError || 'La pestaña no devolvió el DOM.');
    assert.equal(result.observation.screenshot, undefined);
    return result.observation.dom;
  };
  const initial = await observe();
  const history = await browser.listHistory();
  assert.deepEqual(history.map(entry => entry.url), [`${origin}/catalogo`]);
  const historyFile = path.join(sandbox, 'integrated-browser', 'perfiles', 'sin-sesion', 'history.sqlite');
  const backup = fs.readFileSync(`${historyFile}.recovery.bin`);
  const snapshot = JSON.parse(safeStorage.decryptString(backup));
  assert.equal(snapshot.scope, historyFile);
  assert.equal(Buffer.from(snapshot.data, 'base64').subarray(0, 16).toString(), 'SQLite format 3\0');
  const select = initial.controls.find(control => control.tag === 'select');
  assert.deepEqual(select?.options, ['Elige una versión', supported]);
  await assert.rejects(browser.clickElement(select.ref, unsupported), /opción|selector/i);
  await browser.clickElement(select.ref, supported);

  const changed = await observe();
  assert.match(changed.text, /Paquete disponible/);
  const link = changed.controls.find(control => control.name === 'Descargar paquete de prueba');
  assert.ok(link?.ref, 'El catálogo no mostró el enlace de descarga.');
  await browser.clickElement(link.ref);
  const pending = await waitForDownload(browser, 'progressing');
  assert.equal(pending.savedPath, undefined);
  assert.equal(typeof completeDownload, 'function');
  completeDownload();
  const downloaded = await waitForDownload(browser, 'completed');
  assert.equal(downloaded.id, pending.id);
  assert.equal(downloaded.savedPath, path.join(downloads, filename));
  assert.equal(fs.readFileSync(downloaded.savedPath, 'utf8'), payload);
  assert.equal(browser.listDownloads().length, 1);
  assert.equal(downloadRequests, 1);
  assert.equal(browser.getState().activeTabId, tabId);
  assert.equal(browser.getState().agentControlling, false);
  assert.equal(BrowserWindow.getAllWindows().length, 1);

  const report = { electron: process.versions.electron, catalog: true, isolatedHistoryBackup: true, disabledOptionRejected: true,
    downloadVerified: true, pendingHadNoPath: true, sameTab: true, agentControlActivated: false, extraWindowOpened: false };
  fs.writeFileSync(evidence, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log('Catálogo, selección y archivo verificados en la pestaña integrada.');
  clearTimeout(timeout);
  cleanup();
  app.exit(0);
}).catch(error => {
  console.error(error.message);
  clearTimeout(timeout);
  cleanup();
  app.exit(1);
});
