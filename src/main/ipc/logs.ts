import { dialog, ipcMain, shell } from 'electron'
import {
  exportApplicationLogs,
  getApplicationLogPath,
  logRendererError,
  readApplicationLogs
} from '../services/appLogger'

export function registerLogsIpc(): void {
  ipcMain.handle('logs:read', () => {
    try {
      return { ok: true, data: readApplicationLogs() }
    } catch (error) {
      console.error('Unable to read application logs:', error)
      return { ok: false, error: { code: 'LOG_READ_ERROR', message: 'خواندن گزارش خطا ناموفق بود.' } }
    }
  })

  ipcMain.handle('logs:clientError', (_event, message: string) => {
    if (typeof message !== 'string' || message.length === 0 || message.length > 12000) {
      return { ok: false, error: { code: 'VALIDATION', message: 'گزارش خطا نامعتبر است.' } }
    }
    logRendererError(message)
    return { ok: true }
  })

  ipcMain.handle('logs:export', async () => {
    try {
      const result = await dialog.showSaveDialog({
        title: 'ذخیره‌ی گزارش برنامه',
        defaultPath: 'manageos.log',
        filters: [{ name: 'گزارش متنی', extensions: ['log', 'txt'] }]
      })
      if (result.canceled || !result.filePath) return { ok: true, data: false }
      exportApplicationLogs(result.filePath)
      return { ok: true, data: true }
    } catch (error) {
      console.error('Unable to export application logs:', error)
      return { ok: false, error: { code: 'LOG_EXPORT_ERROR', message: 'ذخیره‌ی گزارش خطا ناموفق بود.' } }
    }
  })

  ipcMain.handle('logs:openFolder', async () => {
    try {
      shell.showItemInFolder(getApplicationLogPath())
      return { ok: true }
    } catch (error) {
      console.error('Unable to open application log:', error)
      return { ok: false, error: { code: 'LOG_OPEN_ERROR', message: 'باز کردن محل گزارش خطا ناموفق بود.' } }
    }
  })

}
