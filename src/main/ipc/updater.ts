import { app, ipcMain, BrowserWindow } from 'electron'
import { autoUpdater, CancellationToken } from 'electron-updater'

export type UpdaterStatus =
  | { status: 'checking' }
  | { status: 'available'; version: string; releaseNotes?: string }
  | { status: 'not-available' }
  | { status: 'downloading'; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string }

let mainWindowRef: BrowserWindow | null = null
let downloadCancellationToken: CancellationToken | null = null

function sendStatus(data: UpdaterStatus): void {
  mainWindowRef?.webContents.send('updater:status', data)
}

function formatReleaseNotes(
  releaseNotes: string | Array<{ version: string; note: string | null }> | null | undefined
): string | undefined {
  if (typeof releaseNotes === 'string') return releaseNotes.trim() || undefined
  if (!releaseNotes?.length) return undefined

  const formattedNotes = releaseNotes
    .map(({ version, note }) => {
      const content = note?.trim()
      return content ? `نسخه ${version}\n${content}` : ''
    })
    .filter(Boolean)
    .join('\n\n')

  return formattedNotes || undefined
}

/**
 * فقط یک‌بار (در شروع برنامه) IPC ها و Listener های autoUpdater ثبت می‌شن.
 * autoUpdater در حالت توسعه (npm run dev) کار نمی‌کنه چون هیچ نسخه‌ی منتشرشده‌ای
 * برای مقایسه وجود نداره - این طبیعیه و خطا محسوب نمی‌شه.
 */
export function registerUpdaterIpc(mainWindow: BrowserWindow): void {
  mainWindowRef = mainWindow
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false

  autoUpdater.on('checking-for-update', () => sendStatus({ status: 'checking' }))
  autoUpdater.on('update-available', (info) => {
    const releaseNotes = formatReleaseNotes(info.releaseNotes)
    sendStatus({
      status: 'available',
      version: info.version,
      ...(releaseNotes ? { releaseNotes } : {})
    })
  })
  autoUpdater.on('update-not-available', () => sendStatus({ status: 'not-available' }))
  autoUpdater.on('update-cancelled', () => sendStatus({ status: 'cancelled' }))
  autoUpdater.on('download-progress', (progress) =>
    sendStatus({ status: 'downloading', percent: Math.round(progress.percent) })
  )
  autoUpdater.on('update-downloaded', (info) =>
    sendStatus({ status: 'downloaded', version: info.version })
  )
  autoUpdater.on('error', (error) =>
    sendStatus({ status: 'error', message: error.message || 'خطای ناشناخته در بررسی آپدیت' })
  )

  ipcMain.handle('updater:check', async () => {
    try {
      await autoUpdater.checkForUpdates()
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'UPDATE_ERROR', message: 'خطا در بررسی آپدیت جدید' } }
    }
  })

  ipcMain.handle('updater:download', async () => {
    if (downloadCancellationToken) {
      return {
        ok: false,
        error: { code: 'UPDATE_DOWNLOAD_IN_PROGRESS', message: 'دانلود به‌روزرسانی در حال انجام است.' }
      }
    }

    const cancellationToken = new CancellationToken()
    downloadCancellationToken = cancellationToken
    sendStatus({ status: 'downloading', percent: 0 })

    try {
      await autoUpdater.downloadUpdate(cancellationToken)
      return { ok: true }
    } catch (error) {
      if (cancellationToken.cancelled) return { ok: true }
      console.error(error)
      const message = error instanceof Error ? error.message : 'دانلود به‌روزرسانی ناموفق بود.'
      sendStatus({ status: 'error', message })
      return { ok: false, error: { code: 'UPDATE_DOWNLOAD_FAILED', message } }
    } finally {
      if (downloadCancellationToken === cancellationToken) downloadCancellationToken = null
      cancellationToken.dispose()
    }
  })

  ipcMain.handle('updater:cancelDownload', () => {
    if (!downloadCancellationToken) {
      return {
        ok: false,
        error: { code: 'NO_UPDATE_DOWNLOAD', message: 'دانلود فعالی برای لغو وجود ندارد.' }
      }
    }

    downloadCancellationToken.cancel()
    return { ok: true }
  })

  ipcMain.handle('updater:installNow', () => {
    autoUpdater.quitAndInstall()
  })

  ipcMain.handle('system:getAppVersion', () => app.getVersion())
}

export function checkForUpdatesInBackground(): void {
  autoUpdater.checkForUpdates().catch((error) => {
    console.error('Background update check failed:', error)
  })
}
