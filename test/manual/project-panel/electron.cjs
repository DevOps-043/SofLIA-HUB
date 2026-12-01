// Proceso de prueba aislado; nunca monta credenciales ni el preload del producto.
const { app, BrowserWindow, session } = require("electron");
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'soflia-project-panel-qa-')));
app.whenReady().then(async () => {
  const preview = new URL(process.env.PROJECT_PANEL_PREVIEW_URL);
  if (preview.protocol === 'file:') {
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: /^(https?|wss?):/i.test(details.url) }));
  }
  const window = new BrowserWindow({
    show: false,
    width: 1440,
    height: 1000,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  process.on('message', async message => {
    if (message?.type === 'resize') {
      const { width, height, zoom } = message;
      if (![width, height, zoom].every(Number.isFinite)) return;
      window.setContentSize(width, height);
      window.webContents.setZoomFactor(zoom);
    }
    if (message?.type === 'capture') {
      try {
        const options = { stayHidden: true, stayAwake: true };
        await window.webContents.capturePage(message.rectangle, options);
        await new Promise(resolve => setTimeout(resolve, 120));
        const image = await window.webContents.capturePage(message.rectangle, options);
        if (image.isEmpty()) throw new Error('Electron devolvió una captura vacía.');
        process.send({ png: image.toPNG().toString('base64') });
      } catch (error) {
        process.send({ error: error.message });
      }
    }
  });
  await window.loadURL(preview.href);
});
app.on("window-all-closed", () => app.quit());
