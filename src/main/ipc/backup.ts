import { app, ipcMain, shell } from 'electron'
import {
  createBackup,
  exportBackupToUserPath,
  getBackupsFolderPath,
  listBackups,
  restoreFromAutoBackup,
  restoreFromUserSelectedFile,
  validateBackupFile
} from '../services/backupService'
import { resetAllData } from '../database/client'

export function registerBackupIpc(): void {
  ipcMain.handle('backup:list', () => {
    try {
      const backups = listBackups().map(({ path: _path, ...backup }) => backup)
      return { ok: true, data: backups }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'BACKUP_ERROR', message: 'خطا در دریافت لیست بک‌آپ‌ها' } }
    }
  })

  ipcMain.handle('backup:createManualInAppFolder', async () => {
    try {
      const path = await createBackup()
      if (!validateBackupFile(path)) {
        return { ok: false, error: { code: 'BACKUP_INVALID', message: 'اعتبارسنجی نسخه‌ی پشتیبان انجام نشد.' } }
      }
      return { ok: true, data: { path } }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'BACKUP_ERROR', message: 'خطا در تهیه‌ی بک‌آپ' } }
    }
  })

  ipcMain.handle('backup:exportToFile', async () => {
    const result = await exportBackupToUserPath()
    if (result.ok && !validateBackupFile(result.path)) {
      return { ok: false, error: { code: 'BACKUP_INVALID', message: 'فایل پشتیبان ذخیره شد، اما اعتبارسنجی آن موفق نبود.' } }
    }
    if (!result.ok) {
      if (result.canceled) return { ok: false, error: { code: 'CANCELED', message: '' } }
      return {
        ok: false,
        error: { code: 'BACKUP_ERROR', message: result.message ?? 'خطا در ذخیره‌ی بک‌آپ' }
      }
    }
    return { ok: true, data: { path: result.path } }
  })

  ipcMain.handle('backup:restoreFromFile', async () => {
    const result = await restoreFromUserSelectedFile()
    if (result.canceled) return { ok: false, error: { code: 'CANCELED', message: '' } }
    if (!result.ok) {
      return {
        ok: false,
        error: { code: 'RESTORE_ERROR', message: result.message ?? 'خطا در بازیابی' }
      }
    }
    return { ok: true }
  })

  ipcMain.handle('backup:restoreFromAutoBackup', async (_event, fileName: string) => {
    const result = await restoreFromAutoBackup(fileName)
    if (!result.ok) {
      return {
        ok: false,
        error: { code: 'RESTORE_ERROR', message: result.message ?? 'خطا در بازیابی' }
      }
    }
    return { ok: true }
  })

  ipcMain.handle('backup:openFolder', () => {
    shell.openPath(getBackupsFolderPath())
  })

  // عملیات حساس: تأیید مجدد در رابط کاربری گرفته می‌شه (طبق EG-13)
  ipcMain.handle('backup:resetAllData', async (_event, backupFirst: boolean) => {
    try {
      if (backupFirst) await createBackup()
      resetAllData()
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'RESET_ERROR', message: 'خطا در پاک کردن اطلاعات' } }
    }
  })

  ipcMain.handle('backup:relaunchApp', () => {
    app.relaunch()
    app.exit(0)
  })
}
