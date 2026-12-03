/**
 * IPC handlers para el servicio de auto-actualización.
 */
import { ipcMain, type BrowserWindow } from 'electron'
import type { UpdaterService } from './updater-service'
import { updaterErrorMessage } from './updater/error-message'

export function registerUpdaterHandlers(
  updaterService: UpdaterService,
  getMainWindow: () => BrowserWindow | null,
): void {
  // ─── Invoke handlers (request-response) ────────────────────────
  ipcMain.handle('updater:check-for-updates', async () => {
    try {
      const status = await updaterService.checkForUpdates()
      return { success: true, ...status }
    } catch (err) {
      return { success: false, error: updaterErrorMessage(err, 'No se pudieron buscar actualizaciones.') }
    }
  })

  ipcMain.handle('updater:download-update', async () => {
    try {
      await updaterService.downloadUpdate()
      return { success: true }
    } catch (err) {
      return { success: false, error: updaterErrorMessage(err, 'No se pudo descargar la actualización.') }
    }
  })

  ipcMain.handle('updater:install-update', async (event) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents
      || !event.senderFrame || event.senderFrame !== mainWindow.webContents.mainFrame) {
      return { success: false, error: 'sender_denied' };
    }
    try {
      await updaterService.installUpdate()
      return { success: true }
    } catch {
      return { success: false, error: 'No se instaló la actualización. Revisa que esté descargada y confirma el guardado antes de salir.' }
    }
  })

  ipcMain.handle('updater:get-status', async () => {
    return updaterService.getStatus()
  })

  // ─── Event forwarding (main → renderer) ────────────────────────
  updaterService.on('update-available', (data) => {
    getMainWindow()?.webContents.send('updater:update-available', data)
  })

  updaterService.on('download-progress', (data) => {
    getMainWindow()?.webContents.send('updater:download-progress', data)
  })

  updaterService.on('update-downloaded', (data) => {
    getMainWindow()?.webContents.send('updater:update-downloaded', data)
  })

  updaterService.on('error', (data) => {
    getMainWindow()?.webContents.send('updater:error', data)
  })

  console.log('[UpdaterHandlers] Registrados correctamente')
}
