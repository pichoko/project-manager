import { randomUUID } from 'crypto'
import { getDatabase } from '../database/client'
import { timeline } from '../database/schema'
import {
  createNote as createNoteRecord,
  deleteNote as deleteNoteRecord,
  listNotesByProject,
  updateNote as updateNoteRecord
} from '../database/repositories/notes'

export function listNotes(projectId: string) {
  return listNotesByProject(projectId)
}

export function createNote(projectId: string, content: string): string {
  const id = createNoteRecord(projectId, content)
  getDatabase()
    .insert(timeline)
    .values({
      id: randomUUID(),
      projectId,
      eventType: 'note_added',
      title: 'یادداشت اضافه شد',
      description: content.length > 80 ? content.slice(0, 80) + '…' : content,
      eventDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    })
    .run()
  return id
}

export function updateNote(id: string, content: string): void {
  updateNoteRecord(id, content)
}

export function deleteNote(id: string): void {
  deleteNoteRecord(id)
}
