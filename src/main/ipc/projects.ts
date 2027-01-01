import { ipcMain } from 'electron'
import {
  changeProjectStatusStage,
  createProject,
  deleteProject,
  getProject,
  getProjectStatusStageHistory,
  getProjectStageDurations,
  listDeletedProjects,
  listProjects,
  purgeArchivedProject,
  purgeArchivedProjects,
  restoreProject,
  searchProjects,
  updateProject,
  setProjectReceivableFollowUpPaused,
  updateLatestProjectStatusStageHistoryDate,
  updateProjectStatusStageHistoryDate,
  updateProjectStageDurations,
  updateQuotaDeduction,
  type ChangeStatusStageInput,
  type CreateProjectRequest,
  type UpdateQuotaDeductionRequest,
  type ProjectStageDurationInput
} from '../services/projectService'
import type { CreateProjectInput } from '../database/repositories/projects'

interface SqliteLikeError {
  code?: string
  message: string
}

function isSqliteError(error: unknown): error is SqliteLikeError {
  return typeof error === 'object' && error !== null && 'message' in error
}

export function registerProjectsIpc(): void {
  ipcMain.handle('projects:list', () => {
    try {
      return { ok: true, data: listProjects() }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت لیست پروژه‌ها' } }
    }
  })

  ipcMain.handle('projects:getById', (_event, id: string) => {
    try {
      const project = getProject(id)
      if (!project) {
        return { ok: false, error: { code: 'NOT_FOUND', message: 'پروژه یافت نشد' } }
      }
      return { ok: true, data: project }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت پروژه' } }
    }
  })

  ipcMain.handle('projects:create', (_event, input: CreateProjectRequest) => {
    try {
      const id = createProject(input)
      return { ok: true, data: { id } }
    } catch (error) {
      if (isSqliteError(error) && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return {
          ok: false,
          error: { code: 'DUPLICATE_PROJECT_NUMBER', message: 'این شماره پروژه قبلاً ثبت شده است.' }
        }
      }
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در ثبت پروژه' } }
    }
  })

  ipcMain.handle('projects:update', (_event, id: string, input: Partial<CreateProjectInput>) => {
    try {
      updateProject(id, input)
      return { ok: true }
    } catch (error) {
      if (isSqliteError(error) && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return {
          ok: false,
          error: { code: 'DUPLICATE_PROJECT_NUMBER', message: 'این شماره پروژه قبلاً ثبت شده است.' }
        }
      }
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در ویرایش پروژه' } }
    }
  })

  ipcMain.handle('projects:setReceivableFollowUpPaused', (_event, id: string, paused: unknown) => {
    try {
      if (typeof paused !== 'boolean') {
        return {
          ok: false,
          error: { code: 'VALIDATION', message: 'وضعیت پیگیری مطالبات معتبر نیست.' }
        }
      }
      setProjectReceivableFollowUpPaused(id, paused)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: {
          code: 'RECEIVABLE_FOLLOW_UP_ERROR',
          message: error instanceof Error ? error.message : 'تغییر وضعیت پیگیری مطالبات ناموفق بود.'
        }
      }
    }
  })

  ipcMain.handle(
    'projects:changeStatusStage',
    (_event, id: string, input: ChangeStatusStageInput) => {
      try {
        changeProjectStatusStage(id, input)
        return { ok: true }
      } catch (error) {
        console.error(error)
        return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در تغییر وضعیت/مرحله' } }
      }
    }
  )

  ipcMain.handle(
    'projects:updateQuotaDeduction',
    (_event, id: string, input: UpdateQuotaDeductionRequest) => {
      try {
        updateQuotaDeduction(id, input)
        return { ok: true }
      } catch (error) {
        console.error(error)
        return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در ثبت اطلاعات کسر سهمیه' } }
      }
    }
  )

  ipcMain.handle('projects:statusStageHistory', (_event, id: string) => {
    try {
      return { ok: true, data: getProjectStatusStageHistory(id) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت تاریخچه' } }
    }
  })

  ipcMain.handle('projects:stageDurations', (_event, id: string) => {
    try {
      return { ok: true, data: getProjectStageDurations(id) }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: {
          code: 'PROJECT_STAGE_DURATIONS_ERROR',
          message: error instanceof Error ? error.message : 'خطا در دریافت مدت مراحل پروژه'
        }
      }
    }
  })

  ipcMain.handle(
    'projects:updateStageDurations',
    (_event, id: string, durations: ProjectStageDurationInput[]) => {
      try {
        if (
          !Array.isArray(durations) ||
          durations.some((duration) =>
            !duration ||
            typeof duration.stageId !== 'string' ||
            (duration.allowedWorkdays !== null && typeof duration.allowedWorkdays !== 'number')
          )
        ) {
          return {
            ok: false,
            error: { code: 'VALIDATION', message: 'اطلاعات مدت مراحل معتبر نیست.' }
          }
        }
        updateProjectStageDurations(id, durations)
        return { ok: true }
      } catch (error) {
        console.error(error)
        return {
          ok: false,
          error: {
            code: 'UPDATE_PROJECT_STAGE_DURATIONS_ERROR',
            message: error instanceof Error ? error.message : 'ذخیره‌ی مدت مراحل ناموفق بود.'
          }
        }
      }
    }
  )

  ipcMain.handle(
    'projects:updateStatusStageHistoryDate',
    (_event, projectId: string, eventId: string, eventDate: string) => {
      try {
        updateProjectStatusStageHistoryDate(projectId, eventId, eventDate)
        return { ok: true }
      } catch (error) {
        console.error(error)
        return {
          ok: false,
          error: {
            code: 'UPDATE_HISTORY_DATE_ERROR',
            message: error instanceof Error ? error.message : 'ویرایش تاریخ تغییر ناموفق بود.'
          }
        }
      }
    }
  )

  ipcMain.handle(
    'projects:updateLatestStatusStageHistoryDate',
    (_event, projectId: string, eventDate: string) => {
      try {
        updateLatestProjectStatusStageHistoryDate(projectId, eventDate)
        return { ok: true }
      } catch (error) {
        console.error(error)
        return {
          ok: false,
          error: {
            code: 'UPDATE_LATEST_HISTORY_DATE_ERROR',
            message: error instanceof Error ? error.message : 'ویرایش تاریخ آخرین تغییر ناموفق بود.'
          }
        }
      }
    }
  )

  ipcMain.handle('projects:delete', (_event, id: string) => {
    try {
      deleteProject(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در حذف پروژه' } }
    }
  })

  ipcMain.handle('projects:restore', (_event, id: string) => {
    try {
      restoreProject(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در بازیابی پروژه' } }
    }
  })

  ipcMain.handle('projects:listDeleted', () => {
    try {
      return { ok: true, data: listDeletedProjects() }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت پروژه‌های حذف‌شده' } }
    }
  })

  ipcMain.handle('projects:purgeArchived', () => {
    try {
      return { ok: true, data: { deletedCount: purgeArchivedProjects() } }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'پاک‌سازی بایگانی ناموفق بود.' } }
    }
  })

  ipcMain.handle('projects:purgeArchivedOne', (_event, id: string) => {
    try {
      purgeArchivedProject(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: {
          code: 'PURGE_ARCHIVED_PROJECT_ERROR',
          message: error instanceof Error ? error.message : 'حذف دائمی پروژه ناموفق بود.'
        }
      }
    }
  })

  ipcMain.handle('projects:search', (_event, query: string) => {
    try {
      return { ok: true, data: searchProjects(query) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در جستجو' } }
    }
  })
}
