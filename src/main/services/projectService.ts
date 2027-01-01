import { randomUUID } from 'crypto'
import { and, eq } from 'drizzle-orm'
import { getDatabase, getFirstActiveSetting } from '../database/client'
import { projectEvents, projectStageDurations, projects, settings, timeline } from '../database/schema'
import { removeProjectAttachmentFiles } from './attachmentService'
import {
  createProject as createProjectRecord,
  getProjectById,
  purgeArchivedProject as purgeArchivedProjectRecord,
  listDeletedProjects as listDeletedProjectRecords,
  listProjects as listProjectRecords,
  purgeArchivedProjects as purgeArchivedProjectRecords,
  restoreProject as restoreProjectRecord,
  softDeleteProject,
  updateProject as updateProjectRecord,
  updateProjectStatusStage,
  updateQuotaDeduction as updateQuotaDeductionRecord,
  type CreateProjectInput as RepositoryCreateProjectInput
} from '../database/repositories/projects'
import { listSettingsByCategory } from '../database/repositories/settings'
import { computeFinancialSummary } from './financial/summary'

// در رابط کاربری، statusId/stageId دیگه از فرم ساخت پروژه گرفته نمی‌شن (طبق تصمیم اخیر) -
// اگه کاربر چیزی نفرسته، اولین وضعیت/مرحله‌ی فعال به‌صورت خودکار انتخاب می‌شه.
export type CreateProjectRequest = Omit<RepositoryCreateProjectInput, 'statusId' | 'stageId'> & {
  statusId?: string
  stageId?: string
}

export function listProjects() {
  return listProjectRecords()
}

export function listDeletedProjects() {
  return listDeletedProjectRecords()
}

export function purgeArchivedProjects(): number {
  const result = purgeArchivedProjectRecords()
  removeProjectAttachmentFiles(result.attachmentPaths)
  return result.deletedCount
}

export function purgeArchivedProject(projectId: string): void {
  const result = purgeArchivedProjectRecord(projectId)
  removeProjectAttachmentFiles(result.attachmentPaths)
}

export function getProject(id: string) {
  return getProjectById(id)
}

/** نرمال‌سازی ي↔ی و ك↔ک تا جستجو مستقل از تفاوت کیبورد/منبع کپی کار کنه */
function normalizeForSearch(text: string): string {
  return text.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim().toLowerCase()
}

/** جستجو در تمام فیلدهای متنی پروژه (از جمله توضیحات) - فیلتر در حافظه، مناسب مقیاس دفتر شخصی */
export function searchProjects(query: string) {
  const q = normalizeForSearch(query)
  if (!q) return []
  return listProjectRecords().filter((p) => {
    const haystack = normalizeForSearch(
      [
        p.projectNumber, p.projectName, p.ownerName, p.phoneNumber, p.city, p.address,
        p.renovationCode, p.projectCode, p.registrationPlate, p.referrerName, p.checkerName, p.description
      ]
        .filter(Boolean)
        .join(' ')
    )
    return haystack.includes(q)
  })
}

function resolveDefaultStatusAndStage(): { statusId: string; stageId: string } {
  const status = getFirstActiveSetting('status')
  const stage = getFirstActiveSetting('stage')
  if (!status || !stage) {
    throw new Error('هیچ وضعیت یا مرحله‌ی فعالی در تنظیمات پیدا نشد.')
  }
  return { statusId: status.id, stageId: stage.id }
}

/**
 * ثبت پروژه + ثبت خودکار رویداد «پروژه ایجاد شد» در Timeline.
 * طبق EG-12 (Logging & Audit Strategy): ایجاد پروژه یکی از رویدادهای الزامی Timeline است.
 */
export function createProject(input: CreateProjectRequest): string {
  const defaults = input.statusId && input.stageId ? null : resolveDefaultStatusAndStage()

  const id = createProjectRecord({
    ...input,
    statusId: input.statusId ?? defaults!.statusId,
    stageId: input.stageId ?? defaults!.stageId
  })

  const db = getDatabase()
  db.insert(timeline)
    .values({
      id: randomUUID(),
      projectId: id,
      eventType: 'project_created',
      title: 'پروژه ایجاد شد',
      eventDate: new Date().toISOString(),
      createdAt: new Date().toISOString()
    })
    .run()

  return id
}

export function updateProject(id: string, input: Partial<RepositoryCreateProjectInput>): void {
  updateProjectRecord(id, input)
}

export function setProjectReceivableFollowUpPaused(projectId: string, paused: boolean): void {
  const project = getProjectById(projectId)
  if (!project) throw new Error('پروژه یافت نشد.')
  if (computeFinancialSummary(projectId).balance <= 0) {
    throw new Error('برای تغییر وضعیت پیگیری، پروژه باید مانده‌ی قابل‌دریافت داشته باشد.')
  }
  if (project.receivableFollowUpPaused === paused) return

  const now = new Date().toISOString()
  getDatabase().transaction((tx) => {
    tx.update(projects)
      .set({ receivableFollowUpPaused: paused, updatedAt: now })
      .where(eq(projects.id, projectId))
      .run()
    tx.insert(timeline)
      .values({
        id: randomUUID(),
        projectId,
        eventType: 'receivable_follow_up_changed',
        title: paused ? 'پیگیری مطالبات بسته شد' : 'پیگیری مطالبات ادامه پیدا کرد',
        description: paused
          ? 'این پروژه از محاسبه‌ی خواب پول و فهرست مطالبات باز خارج شد؛ مانده‌ی قرارداد حفظ شد.'
          : 'این پروژه دوباره در محاسبه‌ی خواب پول و فهرست مطالبات باز قرار گرفت.',
        eventDate: now,
        createdAt: now
      })
      .run()
  })
}

export interface ChangeStatusStageInput {
  statusId?: string
  stageId?: string
  reason?: string
  eventDate?: string
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/**
 * هر تغییر وضعیت یا مرحله باید تاریخ‌دار و قابل‌پیگیری باشه (طبق درخواست کاربر و
 * قوانین ProjectEvents/Timeline در Blueprint). هر فیلدی که واقعاً تغییر کنه، یک رکورد
 * مستقل در project_events (با مقدار قبلی/جدید) و یک رویداد در Timeline می‌سازه.
 */
export function changeProjectStatusStage(projectId: string, input: ChangeStatusStageInput): void {
  const project = getProjectById(projectId)
  if (!project) throw new Error('پروژه یافت نشد')

  const db = getDatabase()
  const now = new Date().toISOString()
  const eventDate = input.eventDate ?? now
  if (input.eventDate && !isValidIsoDate(input.eventDate)) {
    throw new Error('تاریخ تغییر معتبر نیست.')
  }

  const statusOptions = listSettingsByCategory('status')
  const stageOptions = listSettingsByCategory('stage')

  const logChange = (
    eventType: 'status_changed' | 'stage_changed',
    oldId: string,
    newId: string,
    options: Array<{ id: string; name: string }>,
    label: string
  ): void => {
    const oldName = options.find((o) => o.id === oldId)?.name ?? oldId
    const newName = options.find((o) => o.id === newId)?.name ?? newId

    db.insert(projectEvents)
      .values({
        id: randomUUID(),
        projectId,
        eventType,
        oldValue: oldName,
        newValue: newName,
        reason: input.reason ?? null,
        eventDate,
        createdAt: now
      })
      .run()

    db.insert(timeline)
      .values({
        id: randomUUID(),
        projectId,
        eventType,
        title: `${label} تغییر کرد`,
        description: `${oldName} ← ${newName}`,
        eventDate,
        createdAt: now
      })
      .run()
  }

  if (input.statusId && input.statusId !== project.statusId) {
    logChange('status_changed', project.statusId, input.statusId, statusOptions, 'وضعیت')
  }
  if (input.stageId && input.stageId !== project.stageId) {
    logChange('stage_changed', project.stageId, input.stageId, stageOptions, 'مرحله')
  }

  updateProjectStatusStage(projectId, {
    statusId: input.statusId,
    stageId: input.stageId
  })
}

export interface UpdateQuotaDeductionRequest {
  quotaDeductorName?: string
  quotaDeductionDate?: string
}

export function updateQuotaDeduction(projectId: string, input: UpdateQuotaDeductionRequest): void {
  updateQuotaDeductionRecord(projectId, input)

  const db = getDatabase()
  const now = new Date().toISOString()
  db.insert(timeline)
    .values({
      id: randomUUID(),
      projectId,
      eventType: 'quota_deduction_updated',
      title: 'اطلاعات کسر سهمیه ثبت/ویرایش شد',
      description: input.quotaDeductorName
        ? `کسر سهمیه توسط ${input.quotaDeductorName} در تاریخ ${input.quotaDeductionDate ?? '—'}`
        : null,
      eventDate: now,
      createdAt: now
    })
    .run()
}

export function getProjectStatusStageHistory(projectId: string) {
  const db = getDatabase()
  return db.select().from(projectEvents).where(eq(projectEvents.projectId, projectId)).all()
}

export interface ProjectStageDurationInput {
  stageId: string
  allowedWorkdays: number | null
}

export function getProjectStageDurations(projectId: string) {
  if (!getProjectById(projectId)) throw new Error('پروژه یافت نشد')
  return getDatabase()
    .select({
      stageId: projectStageDurations.stageId,
      allowedWorkdays: projectStageDurations.allowedWorkdays
    })
    .from(projectStageDurations)
    .where(eq(projectStageDurations.projectId, projectId))
    .all()
}

export function updateProjectStageDurations(
  projectId: string,
  durations: ProjectStageDurationInput[]
): void {
  if (!getProjectById(projectId)) throw new Error('پروژه یافت نشد')
  const seenStages = new Set<string>()
  const db = getDatabase()
  const availableStageIds = new Set(
    db.select({ id: settings.id }).from(settings).where(eq(settings.category, 'stage')).all()
      .map((stage) => stage.id)
  )

  for (const duration of durations) {
    if (!availableStageIds.has(duration.stageId) || seenStages.has(duration.stageId)) {
      throw new Error('مرحله‌ی انتخاب‌شده معتبر نیست.')
    }
    if (
      duration.allowedWorkdays !== null &&
      (!Number.isSafeInteger(duration.allowedWorkdays) ||
        duration.allowedWorkdays < 1 ||
        duration.allowedWorkdays > 3650)
    ) {
      throw new Error('مدت مجاز هر مرحله باید بین ۱ تا ۳۶۵۰ روز کاری باشد.')
    }
    seenStages.add(duration.stageId)
  }

  db.transaction((tx) => {
    for (const duration of durations) {
      if (duration.allowedWorkdays === null) {
        tx.delete(projectStageDurations)
          .where(and(
            eq(projectStageDurations.projectId, projectId),
            eq(projectStageDurations.stageId, duration.stageId)
          ))
          .run()
        continue
      }

      tx.insert(projectStageDurations)
        .values({
          projectId,
          stageId: duration.stageId,
          allowedWorkdays: duration.allowedWorkdays,
          updatedAt: new Date().toISOString()
        })
        .onConflictDoUpdate({
          target: [projectStageDurations.projectId, projectStageDurations.stageId],
          set: {
            allowedWorkdays: duration.allowedWorkdays,
            updatedAt: new Date().toISOString()
          }
        })
        .run()
    }
  })
}

export function updateProjectStatusStageHistoryDate(
  projectId: string,
  eventId: string,
  eventDate: string
): void {
  if (!isValidIsoDate(eventDate)) throw new Error('تاریخ تغییر معتبر نیست.')

  const db = getDatabase()
  const event = db
    .select()
    .from(projectEvents)
    .where(
      and(
        eq(projectEvents.id, eventId),
        eq(projectEvents.projectId, projectId)
      )
    )
    .get()

  if (!event || !['status_changed', 'stage_changed'].includes(event.eventType)) {
    throw new Error('تغییر وضعیت یا مرحله‌ی موردنظر پیدا نشد.')
  }
  const title = event.eventType === 'status_changed' ? 'وضعیت تغییر کرد' : 'مرحله تغییر کرد'

  db.transaction((tx) => {
    tx.update(projectEvents)
      .set({ eventDate })
      .where(eq(projectEvents.id, eventId))
      .run()

    tx.update(timeline)
      .set({ eventDate })
      .where(
        and(
          eq(timeline.projectId, projectId),
          eq(timeline.eventType, event.eventType),
          eq(timeline.title, title),
          eq(timeline.description, `${event.oldValue} ← ${event.newValue}`),
          eq(timeline.createdAt, event.createdAt)
        )
      )
      .run()
  })
}

export function updateLatestProjectStatusStageHistoryDate(
  projectId: string,
  eventDate: string
): void {
  if (!isValidIsoDate(eventDate)) throw new Error('تاریخ تغییر معتبر نیست.')

  const db = getDatabase()
  const latestEvents = db
    .select()
    .from(projectEvents)
    .where(eq(projectEvents.projectId, projectId))
    .all()
    .filter((event) => event.eventType === 'status_changed' || event.eventType === 'stage_changed')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const latestCreatedAt = latestEvents[0]?.createdAt
  if (!latestCreatedAt) throw new Error('هنوز تغییری برای ویرایش تاریخ ثبت نشده است.')

  const eventsToUpdate = latestEvents.filter((event) => event.createdAt === latestCreatedAt)
  db.transaction((tx) => {
    for (const event of eventsToUpdate) {
      const title = event.eventType === 'status_changed' ? 'وضعیت تغییر کرد' : 'مرحله تغییر کرد'
      tx.update(projectEvents).set({ eventDate }).where(eq(projectEvents.id, event.id)).run()
      tx.update(timeline)
        .set({ eventDate })
        .where(
          and(
            eq(timeline.projectId, projectId),
            eq(timeline.eventType, event.eventType),
            eq(timeline.title, title),
            eq(timeline.description, `${event.oldValue} ← ${event.newValue}`),
            eq(timeline.createdAt, event.createdAt)
          )
        )
        .run()
    }
  })
}

/** حذف نرم (طبق اصل ششم Blueprint) با ثبت در Timeline */
export function deleteProject(projectId: string): void {
  if (!getProjectById(projectId)) throw new Error('پروژه یافت نشد')
  softDeleteProject(projectId)
  getDatabase()
    .insert(timeline)
    .values({
      id: randomUUID(), projectId, eventType: 'project_deleted', title: 'پروژه حذف شد',
      eventDate: new Date().toISOString(), createdAt: new Date().toISOString()
    })
    .run()
}

export function restoreProject(projectId: string): void {
  restoreProjectRecord(projectId)
  getDatabase()
    .insert(timeline)
    .values({
      id: randomUUID(), projectId, eventType: 'project_restored', title: 'پروژه بازیابی شد',
      eventDate: new Date().toISOString(), createdAt: new Date().toISOString()
    })
    .run()
}
