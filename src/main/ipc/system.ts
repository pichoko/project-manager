import { app, BrowserWindow, clipboard, dialog, ipcMain, shell, type OpenDialogOptions } from 'electron'
import { getDatabase, getDatabasePath } from '../database/client'
import { projects } from '../database/schema'
import { getCloseToTrayPreference, setCloseToTrayPreference } from '../services/windowBehaviorService'

export function registerSystemIpc(): void {
  const db = getDatabase()

  ipcMain.handle('db:ping', () => {
    const count = db.select().from(projects).all().length
    return { ok: true, projectCount: count, dbPath: getDatabasePath() }
  })

  ipcMain.handle('db:openFolder', () => {
    shell.showItemInFolder(getDatabasePath())
  })

  // اجرای خودکار با ویندوز - از خود تنظیمات ویندوز خونده/نوشته می‌شه، نیازی به ذخیره‌ی جدا نیست
  ipcMain.handle('system:getAutoLaunch', () => app.getLoginItemSettings().openAtLogin)

  ipcMain.handle('system:setAutoLaunch', (_event, enabled: boolean) => {
    app.setLoginItemSettings({ openAtLogin: enabled })
  })

  ipcMain.handle('system:getCloseToTray', () => {
    try {
      return { ok: true, data: getCloseToTrayPreference() }
    } catch (error) {
      console.error('Unable to read close-to-tray preference:', error)
      return {
        ok: false,
        error: {
          code: 'PREFERENCE_READ_ERROR',
          message: error instanceof Error ? error.message : 'خواندن تنظیم بستن برنامه ناموفق بود.'
        }
      }
    }
  })

  ipcMain.handle('system:setCloseToTray', (_event, enabled: unknown) => {
    if (typeof enabled !== 'boolean') {
      return { ok: false, error: { code: 'VALIDATION', message: 'مقدار تنظیم بستن برنامه معتبر نیست.' } }
    }
    try {
      setCloseToTrayPreference(enabled)
      return { ok: true, data: enabled }
    } catch (error) {
      console.error('Unable to save close-to-tray preference:', error)
      return {
        ok: false,
        error: { code: 'PREFERENCE_WRITE_ERROR', message: error instanceof Error ? error.message : 'ذخیره‌ی تنظیم بستن برنامه ناموفق بود.' }
      }
    }
  })

  ipcMain.handle('system:pickFolder', async (event) => {
    const options: OpenDialogOptions = {
      title: 'انتخاب پوشه‌ی پروژه',
      properties: ['openDirectory']
    }
    const parent = BrowserWindow.fromWebContents(event.sender)
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('system:pickFile', async (event) => {
    const options: OpenDialogOptions = {
      title: 'انتخاب فایل پروژه',
      properties: ['openFile']
    }
    const parent = BrowserWindow.fromWebContents(event.sender)
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('system:openFolderPath', (_event, folderPath: string) => {
    shell.openPath(folderPath)
  })

  ipcMain.handle('clipboard:readText', () => {
    try {
      return { ok: true, data: clipboard.readText() }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'CLIPBOARD_ERROR', message: 'خواندن کلیپ‌بورد ناموفق بود.' } }
    }
  })

  ipcMain.handle('clipboard:writeText', (_event, text: string) => {
    try {
      clipboard.writeText(text)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'CLIPBOARD_ERROR', message: 'کپی در کلیپ‌بورد ناموفق بود.' } }
    }
  })
}
