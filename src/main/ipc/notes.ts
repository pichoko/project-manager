import { ipcMain } from 'electron'
import { createNote, deleteNote, listNotes, updateNote } from '../services/noteService'

export function registerNotesIpc(): void {
  ipcMain.handle('notes:listByProject', (_event, projectId: string) => {
    try {
      return { ok: true, data: listNotes(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت یادداشت‌ها' } }
    }
  })

  ipcMain.handle('notes:create', (_event, projectId: string, content: string) => {
    try {
      return { ok: true, data: { id: createNote(projectId, content) } }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در ثبت یادداشت' } }
    }
  })

  ipcMain.handle('notes:update', (_event, id: string, content: string) => {
    try {
      updateNote(id, content)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در ویرایش یادداشت' } }
    }
  })

  ipcMain.handle('notes:delete', (_event, id: string) => {
    try {
      deleteNote(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در حذف یادداشت' } }
    }
  })
}
