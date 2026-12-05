const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createHash } = require('node:crypto');
const { app, BrowserWindow, WebContentsView } = require('electron');
const [sandbox, expectedVersion, phase] = process.argv.slice(2);
assert.ok(path.isAbsolute(sandbox || '') && path.basename(sandbox).startsWith('pulse-browser-smoke-'));
assert.equal(phase, 'perception'); assert.equal(process.versions.electron, expectedVersion);
for (const name of ['userData', 'sessionData', 'logs', 'crashDumps', 'temp']) {
  const directory = path.join(sandbox, 'perception', name); fs.mkdirSync(directory, { recursive: true }); app.setPath(name, directory);
}
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
const load = name => require(path.join(sandbox, 'compiled/integrated-browser', name + '.js'));
const { BrowserPerceptionState } = load('perception-state');
const { collectIntegratedBrowserDom } = load('page-observation');
const { resolveBrowserElement, sendBrowserClick } = load('page-interaction');
const { browserDomPoint } = load('tab-zoom');
const report = { status: 'running', phase, electron: process.versions.electron, checks: [], artifacts: [], frames: [], captureErrors: [], limitations: [],
  scope: 'Módulos productivos con Electron/DOM reales; el servicio completo y sus permisos se verifican por separado.' };
let server, window, readingView;
const check = label => { report.checks.push(label); console.log('[Smoke] OK: ' + label); };
const deferred = () => { let resolve; const promise = new Promise(yes => { resolve = yes; }); return { promise, resolve }; };
const tick = () => new Promise(resolve => setImmediate(resolve));
void app.whenReady().then(async () => {
  server = http.createServer((request, response) => {
    if (request.url === '/archivo') {
      assert.equal(request.headers.referer, `${origin}/publicacion`);
      response.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename="prueba.txt"' });
      response.end('Transferencia de prueba.');
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'" });
    if (request.url === '/publicacion') { response.end('<!doctype html><a href="/archivo">Descargar prueba</a>'); return; }
    if (request.url === '/marco') { response.end('<!doctype html><a href="/publicacion" target="_top">Ver publicación</a>'); return; }
    if (request.url === '/inicio') {
      response.end('<!doctype html><iframe style="position:absolute;top:120px;left:90px" src="/marco"></iframe>');
      return;
    }
    response.end('<!doctype html><html lang="es"><title>Percepción de prueba</title><style>body{background:white;color:black;font-size:24px}</style><h1>Página de prueba</h1><p>Contenido local ficticio</p><button>Continuar</button></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  window = new BrowserWindow({ show: false, opacity: 0, skipTaskbar: true, width: 800, height: 600,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  const contents = window.webContents;
  const painted = new Promise(resolve => window.once('ready-to-show', resolve));
  contents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith(origin + '/') }));
  let documentToken = 0, revision = 0, policyRevision = 0;
  contents.on('did-start-navigation', (_event, _url, _inPlace, mainFrame) => { if (mainFrame) { documentToken++; revision++; } });
  await contents.loadURL(origin + '/primero');
  // La carga del documento puede resolver antes de que exista un frame del compositor.
  await painted; report.firstPaintReady = true;
  const key = () => ({ tabId: 'qa', url: contents.getURL(), contents, documentToken: String(documentToken),
    loadSequence: documentToken, visualRevision: revision, sessionGeneration: 1, policyRevision, controlRevision: 0 });
  const state = new BrowserPerceptionState({ isCurrent: target => !contents.isDestroyed()
    && target.contents === contents && target.url === contents.getURL() && target.documentToken === String(documentToken)
    && target.loadSequence === documentToken && target.visualRevision === revision && target.policyRevision === policyRevision,
    describeError: error => {
      report.captureErrors.push({ name: error instanceof Error ? error.name : 'Error', message: String(error?.message || 'Fallo de QA').slice(0, 240) });
      return 'Fallo propio de QA';
    } });
  let active = 0, maximum = 0, captures = 0;
  const produce = async (target, hold) => {
    active++; maximum = Math.max(maximum, active); captures++;
    try {
      const image = await contents.capturePage(); report.frames.push({ ...image.getSize(), empty: image.isEmpty() });
      assert.equal(image.isEmpty(), false);
      const png = image.toPNG(); assert.ok(png.length > 100);
      const file = 'frame-' + captures + '.png'; fs.writeFileSync(path.join(sandbox, file), png);
      report.artifacts.push({ file, bytes: png.length, sha256: createHash('sha256').update(png).digest('hex') });
      await hold?.promise;
      return { tabId: target.tabId, url: target.url, capturedAt: new Date().toISOString(), screenshot: image.toDataURL(), revision: target.visualRevision };
    } finally { active--; }
  };
  const initial = key(), hold = deferred();
  const first = state.captureVisual(state.acquire(initial), () => produce(initial, hold));
  await tick(); state.setEnabled(false); state.setEnabled(true);
  const renewed = key(); const second = state.captureVisual(state.acquire(renewed), () => produce(renewed));
  assert.equal(captures, 1); hold.resolve(); assert.equal(await first, null);
  assert.ok(await second); assert.equal(captures, 2); assert.equal(maximum, 1);
  check('pausa/reactivación descarta frame pendiente y serializa una captura nativa nueva');

  const duplicateHold = deferred(), duplicateKey = key(), before = captures;
  const one = state.captureVisual(state.acquire(duplicateKey), () => produce(duplicateKey, duplicateHold));
  const two = state.captureVisual(state.acquire({ ...duplicateKey }), () => { throw new Error('No debe producir dos veces'); });
  await tick(); duplicateHold.resolve(); assert.deepEqual(await one, await two); assert.equal(captures, before + 1);
  check('dos solicitudes compatibles comparten un único frame nativo');

  const domKey = key();
  const observation = await state.captureObservation(state.acquire(domKey), async () => ({ tabId: domKey.tabId,
    capturedAt: new Date().toISOString(), screenshot: state.visual(domKey).screenshot,
    dom: await collectIntegratedBrowserDom(contents, { backend: 'script' }) }));
  fs.writeFileSync(path.join(sandbox, 'dom-qa.json'), JSON.stringify(observation.dom, null, 2));
  assert.equal(observation.dom.title, 'Percepción de prueba'); assert.ok(observation.dom.text.includes('Contenido local ficticio'));
  assert.ok(observation.dom.controls.some(control => control.tag === 'button' && control.text === 'Continuar' && control.name === ''));
  assert.equal(observation.sequence, 1);
  check('DOM productivo en mundo aislado y frame real se publican bajo un ciclo vigente');

  const obsoleteHold = deferred(), obsoleteKey = key();
  const obsolete = state.captureVisual(state.acquire(obsoleteKey), () => produce(obsoleteKey, obsoleteHold));
  await tick(); await contents.loadURL(origin + '/segundo'); await contents.loadURL(origin + '/primero');
  obsoleteHold.resolve(); assert.equal(await obsolete, null); assert.equal(state.visual(key()), null);
  check('navegación ABA a la misma URL no recupera un frame del documento anterior');

  const oldDom = deferred(), domPending = state.captureObservation(state.acquire(key()), async () => {
    const captured = await collectIntegratedBrowserDom(contents, { backend: 'script' }); await oldDom.promise;
    return { tabId: 'qa', capturedAt: new Date().toISOString(), screenshot: 'fixture', dom: captured };
  });
  await tick(); state.reset(); oldDom.resolve(); assert.equal(await domPending, null);
  assert.equal(state.observation(key()), null); assert.equal(state.status(4000).lastError, null);
  check('cierre lógico descarta también lectura DOM pendiente sin error del ciclo anterior');

  const policyHold = deferred(), policyKey = key();
  const policyPending = state.captureVisual(state.acquire(policyKey), () => produce(policyKey, policyHold));
  await tick(); policyRevision++; policyHold.resolve();
  assert.equal(await policyPending, null); assert.equal(state.visual(key()), null);
  check('cambio de política durante un frame nativo impide publicarlo');

  let timerCalls = 0; state.schedule(30, async () => { timerCalls++; }); state.setEnabled(false);
  await new Promise(resolve => setTimeout(resolve, 60)); assert.equal(timerCalls, 0);
  state.setEnabled(true); state.schedule(10, async () => { timerCalls++; });
  await new Promise(resolve => setTimeout(resolve, 60)); assert.equal(timerCalls, 1);
  await new Promise(resolve => setTimeout(resolve, 60)); assert.equal(timerCalls, 1);
  check('timer por evento se cancela al pausar y no se convierte en polling');
  state.reset(); report.maximumConcurrentCaptures = maximum;

  readingView = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  window.contentView.addChildView(readingView);
  readingView.setBounds({ x: 180, y: 70, width: 550, height: 480 });
  window.showInactive();
  const agentContents = readingView.webContents;
  const clickLink = async (label) => {
    const dom = await collectIntegratedBrowserDom(agentContents, { backend: 'script' });
    const ref = dom.controls.find(control => control.text === label)?.ref;
    assert.ok(ref, `El enlace ${label} debe aparecer en el DOM.`);
    const result = await resolveBrowserElement(agentContents, ref);
    assert.ok(result.ok, JSON.stringify(result));
    assert.equal(result.target.occluded, false);
    const point = browserDomPoint(agentContents, result.target, 1);
    // La carga y la lectura DOM pueden terminar antes de que el compositor
    // publique la superficie que recibe el clic físico de esta prueba.
    const frame = await agentContents.capturePage();
    assert.equal(frame.isEmpty(), false, 'El enlace requiere un frame del compositor.');
    sendBrowserClick(agentContents, point.x, point.y);
  };
  await agentContents.loadURL(`${origin}/inicio`);
  const navigated = new Promise(resolve => agentContents.once('did-finish-load', resolve));
  await clickLink('Ver publicación');
  await navigated;
  assert.equal(agentContents.getURL(), `${origin}/publicacion`);
  check('clic físico por referencia de un marco alcanza el destino en un WebContentsView desplazado');

  const savedPath = path.join(sandbox, 'prueba.txt');
  const download = new Promise((resolve, reject) => {
    agentContents.session.once('will-download', (_event, item) => {
      item.setSavePath(savedPath);
      item.once('done', (_done, status) => status === 'completed' ? resolve() : reject(new Error(`Descarga ${status}.`)));
    });
  });
  await clickLink('Descargar prueba');
  await download;
  assert.equal(fs.readFileSync(savedPath, 'utf8'), 'Transferencia de prueba.');
  check('clic físico inicia una descarga nativa con Referer y deja el contenido esperado en disco');

  report.status = 'passed';
  agentContents.close();
  window.destroy(); server.close(); fs.writeFileSync(path.join(sandbox, 'perception.json'), JSON.stringify(report, null, 2)); app.exit(0);
}).catch(error => {
  report.status = 'failed'; report.failure = String(error.message).slice(0, 240);
  fs.writeFileSync(path.join(sandbox, 'perception.json'), JSON.stringify(report, null, 2));
  if (readingView && !readingView.webContents.isDestroyed()) readingView.webContents.close();
  if (window && !window.isDestroyed()) window.destroy(); server?.close(); console.error('[Smoke] Falló percepción: ' + report.failure); app.exit(1);
});
