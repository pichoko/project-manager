import { ipcMain } from 'electron'
import {
  createChecklistItem,
  deleteChecklistItem,
  listChecklist,
  toggleChecklistItem
} from '../services/checklistService'

export function registerChecklistIpc(): void {
  ipcMain.handle('checklist:listByProject', (_event, projectId: string) => {
    try {
      return { ok: true, data: listChecklist(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت چک‌لیست' } }
    }
  })

  ipcMain.handle('checklist:create', (_event, projectId: string, title: string) => {
    try {
      return { ok: true, data: { id: createChecklistItem(projectId, title) } }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در افزودن مورد چک‌لیست' } }
    }
  })

  ipcMain.handle('checklist:toggle', (_event, id: string, completed: boolean) => {
    try {
      toggleChecklistItem(id, completed)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در تغییر وضعیت' } }
    }
  })

  ipcMain.handle('checklist:delete', (_event, id: string) => {
    try {
      deleteChecklistItem(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در حذف مورد چک‌لیست' } }
    }
  })
}
