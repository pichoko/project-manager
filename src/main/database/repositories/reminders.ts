import { randomUUID } from 'crypto'
import { and, asc, eq, isNull, lte, or } from 'drizzle-orm'
import { getDatabase } from '../client'
import { projects, reminders } from '../schema'

export type ReminderPriority = 'low' | 'medium' | 'high'
export type ReminderStatus = 'pending' | 'done' | 'cancelled'

export interface CreateReminderInput {
  projectId?: string
  title: string
  description?: string
  dueDate: string
  dueTime?: string
  priority: ReminderPriority
}

export function listReminders(projectId?: string) {
  const db = getDatabase()
  const query = db
    .select({
      id: reminders.id,
      projectId: reminders.projectId,
      title: reminders.title,
      description: reminders.description,
      dueDate: reminders.dueDate,
      dueTime: reminders.dueTime,
      priority: reminders.priority,
      status: reminders.status,
      createdAt: reminders.createdAt,
      updatedAt: reminders.updatedAt,
      projectNumber: projects.projectNumber,
      projectName: projects.projectName,
      ownerName: projects.ownerName,
      projectCreatedAt: projects.createdAt
    })
    .from(reminders)
    .leftJoin(projects, eq(reminders.projectId, projects.id))

  return (projectId
    ? query.where(eq(reminders.projectId, projectId))
    : query.where(or(isNull(projects.id), isNull(projects.deletedAt)))
  )
    .orderBy(asc(reminders.dueDate), asc(reminders.dueTime), asc(reminders.createdAt))
    .all()
}

export function listPendingRemindersDueBy(dueDate: string) {
  return getDatabase()
    .select({
      id: reminders.id,
      projectId: reminders.projectId,
      title: reminders.title,
      description: reminders.description,
      dueDate: reminders.dueDate,
      dueTime: reminders.dueTime,
      priority: reminders.priority,
      status: reminders.status,
      createdAt: reminders.createdAt,
      updatedAt: reminders.updatedAt,
      projectNumber: projects.projectNumber,
      projectName: projects.projectName,
      ownerName: projects.ownerName,
      projectCreatedAt: projects.createdAt
    })
    .from(reminders)
    .leftJoin(projects, eq(reminders.projectId, projects.id))
    .where(
      and(
        eq(reminders.status, 'pending'),
        lte(reminders.dueDate, dueDate),
        or(isNull(projects.id), isNull(projects.deletedAt))
      )
    )
    .orderBy(asc(reminders.dueDate), asc(reminders.dueTime), asc(reminders.priority))
    .all()
}

export function createReminder(input: CreateReminderInput): string {
  const id = randomUUID()
  const now = new Date().toISOString()
  getDatabase()
    .insert(reminders)
    .values({
      id,
      projectId: input.projectId ?? null,
      title: input.title,
      description: input.description ?? null,
      dueDate: input.dueDate,
      dueTime: input.dueTime ?? null,
      priority: input.priority,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    })
    .run()
  return id
}

export function updateReminderStatus(id: string, status: ReminderStatus): void {
  getDatabase()
    .update(reminders)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(eq(reminders.id, id))
    .run()
}
