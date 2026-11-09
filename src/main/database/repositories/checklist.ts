import { randomUUID } from 'crypto'
import { asc, eq } from 'drizzle-orm'
import { getDatabase } from '../client'
import { checklistItems } from '../schema'

export function listChecklistByProject(projectId: string) {
  return getDatabase()
    .select()
    .from(checklistItems)
    .where(eq(checklistItems.projectId, projectId))
    .orderBy(asc(checklistItems.displayOrder), asc(checklistItems.createdAt))
    .all()
}

export function createChecklistItem(projectId: string, title: string, displayOrder: number): string {
  const id = randomUUID()
  getDatabase()
    .insert(checklistItems)
    .values({ id, projectId, title, completed: false, displayOrder, createdAt: new Date().toISOString() })
    .run()
  return id
}

export function toggleChecklistItem(id: string, completed: boolean): void {
  getDatabase()
    .update(checklistItems)
    .set({ completed, completedAt: completed ? new Date().toISOString() : null })
    .where(eq(checklistItems.id, id))
    .run()
}

export function deleteChecklistItem(id: string): void {
  getDatabase().delete(checklistItems).where(eq(checklistItems.id, id)).run()
}
