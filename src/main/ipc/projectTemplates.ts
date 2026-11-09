import { ipcMain } from 'electron'
import {
  createProjectTemplate,
  deleteProjectTemplate,
  listProjectTemplates,
  type CreateProjectTemplateInput
} from '../services/projectTemplateService'

export function registerProjectTemplatesIpc(): void {
  ipcMain.handle('projectTemplates:list', () => {
    try {
      return { ok: true, data: listProjectTemplates() }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت قالب‌های پروژه' } }
    }
  })

  ipcMain.handle('projectTemplates:create', (_event, input: CreateProjectTemplateInput) => {
    try {
      return { ok: true, data: { id: createProjectTemplate(input) } }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: { code: 'INVALID_PROJECT_TEMPLATE', message: error instanceof Error ? error.message : 'خطا در ثبت قالب پروژه' }
      }
    }
  })

  ipcMain.handle('projectTemplates:delete', (_event, id: string) => {
    try {
      deleteProjectTemplate(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: { code: 'PROJECT_TEMPLATE_DELETE_FAILED', message: error instanceof Error ? error.message : 'خطا در حذف قالب پروژه' }
      }
    }
  })
}
