import { randomUUID } from 'crypto'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { getDatabase } from '../client'
import { notes } from '../schema'

export function listNotesByProject(projectId: string) {
  return getDatabase()
    .select()
    .from(notes)
    .where(and(eq(notes.projectId, projectId), isNull(notes.deletedAt)))
    .orderBy(desc(notes.createdAt))
    .all()
}

export function createNote(projectId: string, content: string): string {
  const id = randomUUID()
  const now = new Date().toISOString()
  getDatabase().insert(notes).values({ id, projectId, content, createdAt: now, updatedAt: now }).run()
  return id
}

export function updateNote(id: string, content: string): void {
  getDatabase()
    .update(notes)
    .set({ content, updatedAt: new Date().toISOString() })
    .where(eq(notes.id, id))
    .run()
}

/** Soft Delete طبق اصل ششم Blueprint */
export function deleteNote(id: string): void {
  getDatabase().update(notes).set({ deletedAt: new Date().toISOString() }).where(eq(notes.id, id)).run()
}
