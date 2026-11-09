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
  referrerName?: string
  checkerName?: string
  folderPath?: string
  initialArea?: number
  floorCount?: number
  frameTypeId?: string
  description?: string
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

export function purgeArchivedProjects(): { deletedCount: number; attachmentPaths: string[] } {
  const db = getDatabase()
  const archivedProjects = db
    .select({ id: projects.id })
    .from(projects)
    .where(isNotNull(projects.deletedAt))
    .all()
  if (archivedProjects.length === 0) return { deletedCount: 0, attachmentPaths: [] }

  const archivedProjectIds = db
    .select({ id: projects.id })
    .from(projects)
    .where(isNotNull(projects.deletedAt))
  const attachmentPaths = db
    .select({ filePath: attachments.filePath })
    .from(attachments)
    .where(inArray(attachments.projectId, archivedProjectIds))
    .all()
    .map((attachment) => attachment.filePath)

  db.transaction((tx) => {
    const projectIds = tx
      .select({ id: projects.id })
      .from(projects)
      .where(isNotNull(projects.deletedAt))
    tx.delete(paymentInstallments).where(inArray(paymentInstallments.projectId, projectIds)).run()
    tx.delete(reminders).where(inArray(reminders.projectId, projectIds)).run()
    tx.delete(financialEvents).where(inArray(financialEvents.projectId, projectIds)).run()
    tx.delete(professionalFees).where(inArray(professionalFees.projectId, projectIds)).run()
    tx.delete(projectEvents).where(inArray(projectEvents.projectId, projectIds)).run()
    tx.delete(notes).where(inArray(notes.projectId, projectIds)).run()
    tx.delete(checklistItems).where(inArray(checklistItems.projectId, projectIds)).run()
    tx.delete(timeline).where(inArray(timeline.projectId, projectIds)).run()
    tx.delete(attachments).where(inArray(attachments.projectId, projectIds)).run()
    tx.delete(projects).where(isNotNull(projects.deletedAt)).run()
  })

  return { deletedCount: archivedProjects.length, attachmentPaths }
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
      referrerName: input.referrerName ?? null,
      checkerName: input.checkerName ?? null,
      folderPath: input.folderPath ?? null,
      statusId: input.statusId,
      stageId: input.stageId,
      initialArea: input.initialArea ?? null,
      floorCount: input.floorCount ?? null,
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
