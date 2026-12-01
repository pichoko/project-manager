import { randomUUID } from 'crypto'
import { and, eq, getTableColumns, inArray, isNull, isNotNull, sql } from 'drizzle-orm'
import { getDatabase } from '../client'
import {
  attachments,
  checklistItems,
  financialEvents,
  notes,
  paymentInstallments,
  professionalFees,
  projectEvents,
  projects,
  reminders,
  timeline
} from '../schema'

export interface CreateProjectInput {
  projectNumber: string
  ownerName: string
  projectName?: string
  phoneNumber?: string
  city?: string
  renovationCode?: string
  projectCode?: string
  registrationPlate?: string
  referrerName?: string
  checkerName?: string
  folderPath?: string | null
  initialArea?: number
  floorCount?: number
  tariffCalculationBasis?: 'both' | 'floors' | 'area'
  frameTypeId?: string
  description?: string | null
  statusId: string
  stageId: string
}

// Repository خالص (EG-03): فقط دسترسی به دیتابیس؛ منطق تجاری در Service.

export function listProjects() {
  const db = getDatabase()
  return db
    .select({
      ...getTableColumns(projects),
      statusDate: sql<string | null>`(
        SELECT event_date
        FROM project_events
        WHERE project_id = ${projects.id} AND event_type = 'status_changed'
        ORDER BY created_at DESC
        LIMIT 1
      )`
    })
    .from(projects)
    .where(isNull(projects.deletedAt))
    .all()
}

export function listDeletedProjects() {
  const db = getDatabase()
  return db.select().from(projects).where(isNotNull(projects.deletedAt)).all()
}

function permanentlyDeleteArchivedProjects(projectIds: string[]): {
  deletedCount: number
  attachmentPaths: string[]
} {
  if (projectIds.length === 0) return { deletedCount: 0, attachmentPaths: [] }
  const db = getDatabase()
  return db.transaction((tx) => {
    const archivedIds = tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(inArray(projects.id, projectIds), isNotNull(projects.deletedAt)))
      .all()
      .map((project) => project.id)
    if (archivedIds.length === 0) return { deletedCount: 0, attachmentPaths: [] }

    const attachmentPaths = tx
      .select({ filePath: attachments.filePath })
      .from(attachments)
      .where(inArray(attachments.projectId, archivedIds))
      .all()
      .map((attachment) => attachment.filePath)

    tx.delete(paymentInstallments).where(inArray(paymentInstallments.projectId, archivedIds)).run()
    tx.delete(reminders).where(inArray(reminders.projectId, archivedIds)).run()
    tx.delete(financialEvents).where(inArray(financialEvents.projectId, archivedIds)).run()
    tx.delete(professionalFees).where(inArray(professionalFees.projectId, archivedIds)).run()
    tx.delete(projectEvents).where(inArray(projectEvents.projectId, archivedIds)).run()
    tx.delete(notes).where(inArray(notes.projectId, archivedIds)).run()
    tx.delete(checklistItems).where(inArray(checklistItems.projectId, archivedIds)).run()
    tx.delete(timeline).where(inArray(timeline.projectId, archivedIds)).run()
    tx.delete(attachments).where(inArray(attachments.projectId, archivedIds)).run()
    tx.delete(projects)
      .where(and(inArray(projects.id, archivedIds), isNotNull(projects.deletedAt)))
      .run()
    return { deletedCount: archivedIds.length, attachmentPaths }
  })
}

export function purgeArchivedProject(id: string): { deletedCount: number; attachmentPaths: string[] } {
  const result = permanentlyDeleteArchivedProjects([id])
  if (result.deletedCount === 0) throw new Error('فقط پروژه‌ی بایگانی‌شده را می‌توان برای همیشه حذف کرد.')
  return result
}

export function purgeArchivedProjects(): { deletedCount: number; attachmentPaths: string[] } {
  const archivedProjectIds = getDatabase()
    .select({ id: projects.id })
    .from(projects)
    .where(isNotNull(projects.deletedAt))
    .all()
    .map((project) => project.id)
  return permanentlyDeleteArchivedProjects(archivedProjectIds)
}

export function getProjectById(id: string) {
  const db = getDatabase()
  return db.select().from(projects).where(eq(projects.id, id)).get()
}

export function createProject(input: CreateProjectInput): string {
  const db = getDatabase()
  const id = randomUUID()
  const now = new Date().toISOString()
  db.insert(projects)
    .values({
      id,
      projectNumber: input.projectNumber,
      projectName: input.projectName ?? null,
      ownerName: input.ownerName,
      phoneNumber: input.phoneNumber ?? null,
      city: input.city ?? null,
      renovationCode: input.renovationCode ?? null,
      projectCode: input.projectCode ?? null,
      registrationPlate: input.registrationPlate ?? null,
      referrerName: input.referrerName ?? null,
      checkerName: input.checkerName ?? null,
      folderPath: input.folderPath ?? null,
      statusId: input.statusId,
      stageId: input.stageId,
      initialArea: input.initialArea ?? null,
      floorCount: input.floorCount ?? null,
      tariffCalculationBasis: input.tariffCalculationBasis ?? 'both',
      frameTypeId: input.frameTypeId ?? null,
      description: input.description ?? null,
      createdAt: now,
      updatedAt: now
    })
    .run()
  return id
}

export function updateProject(id: string, input: Partial<CreateProjectInput>): void {
  const db = getDatabase()
  db.update(projects).set({ ...input, updatedAt: new Date().toISOString() }).where(eq(projects.id, id)).run()
}

export interface UpdateStatusStageInput {
  statusId?: string
  stageId?: string
}

export function updateProjectStatusStage(id: string, input: UpdateStatusStageInput): void {
  const db = getDatabase()
  db.update(projects).set({ ...input, updatedAt: new Date().toISOString() }).where(eq(projects.id, id)).run()
}

export interface UpdateQuotaDeductionInput {
  quotaDeductorName?: string
  quotaDeductionDate?: string
}

export function updateQuotaDeduction(id: string, input: UpdateQuotaDeductionInput): void {
  const db = getDatabase()
  db.update(projects).set({ ...input, updatedAt: new Date().toISOString() }).where(eq(projects.id, id)).run()
}

/** طبق اصل ششم Blueprint: حذف دائمی اطلاعات ممنوع است - فقط Soft Delete */
export function softDeleteProject(id: string): void {
  const db = getDatabase()
  const now = new Date().toISOString()
  db.update(projects)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
    .run()
}

export function restoreProject(id: string): void {
  const db = getDatabase()
  db.update(projects).set({ deletedAt: null, updatedAt: new Date().toISOString() }).where(eq(projects.id, id)).run()
}
