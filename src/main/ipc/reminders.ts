import { ipcMain } from 'electron'
import {
  createReminder,
  listReminders,
  updateReminderStatus
} from '../services/reminderService'
import type { CreateReminderInput, ReminderStatus } from '../database/repositories/reminders'

export function registerRemindersIpc(): void {
  ipcMain.handle('reminders:list', (_event, projectId?: string) => {
    try {
      return { ok: true, data: listReminders(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت یادآورها' } }
    }
  })

  ipcMain.handle('reminders:create', (_event, input: CreateReminderInput) => {
    try {
      return { ok: true, data: { id: createReminder(input) } }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: error instanceof Error ? error.message : 'خطا در ثبت یادآور' }
      }
    }
  })

  ipcMain.handle('reminders:updateStatus', (_event, id: string, status: ReminderStatus) => {
    try {
      updateReminderStatus(id, status)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: error instanceof Error ? error.message : 'خطا در تغییر وضعیت یادآور' }
      }
    }
  })
}
