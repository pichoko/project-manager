import {
  createChecklistItem as createRecord,
  deleteChecklistItem as deleteRecord,
  listChecklistByProject,
  toggleChecklistItem as toggleRecord
} from '../database/repositories/checklist'

export function listChecklist(projectId: string) {
  return listChecklistByProject(projectId)
}

export function createChecklistItem(projectId: string, title: string): string {
  return createRecord(projectId, title, listChecklistByProject(projectId).length)
}

export function toggleChecklistItem(id: string, completed: boolean): void {
  toggleRecord(id, completed)
}

export function deleteChecklistItem(id: string): void {
  deleteRecord(id)
}
