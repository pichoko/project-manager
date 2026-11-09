import { ipcMain } from 'electron'
import {
  addProjectAttachment,
  deleteProjectAttachment,
  listProjectAttachments,
  openProjectAttachment
} from '../services/attachmentService'

export function registerAttachmentsIpc(): void {
  ipcMain.handle('attachments:list', (_event, projectId: string) => {
    try {
      return { ok: true, data: listProjectAttachments(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'ATTACHMENTS_ERROR', message: 'خطا در دریافت فایل‌های پروژه' } }
    }
  })

  ipcMain.handle('attachments:add', async (_event, projectId: string) => {
    try {
      return { ok: true, data: await addProjectAttachment(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'ATTACHMENT_ADD_ERROR', message: error instanceof Error ? error.message : 'خطا در افزودن فایل' } }
    }
  })

  ipcMain.handle('attachments:open', async (_event, id: string) => {
    try {
      await openProjectAttachment(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'ATTACHMENT_OPEN_ERROR', message: error instanceof Error ? error.message : 'خطا در باز کردن فایل' } }
    }
  })

  ipcMain.handle('attachments:delete', async (_event, id: string) => {
    try {
      await deleteProjectAttachment(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'ATTACHMENT_DELETE_ERROR', message: error instanceof Error ? error.message : 'خطا در حذف پیوست' } }
    }
  })
}
