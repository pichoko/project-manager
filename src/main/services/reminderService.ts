import { getProjectById } from '../database/repositories/projects'
import {
  createReminder as createReminderRecord,
  listPendingRemindersDueBy,
  listReminders as listReminderRecords,
  updateReminderStatus as updateReminderStatusRecord,
  type CreateReminderInput,
  type ReminderStatus
} from '../database/repositories/reminders'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const PRIORITIES = new Set(['low', 'medium', 'high'])
const STATUSES = new Set(['pending', 'done', 'cancelled'])

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function listReminders(projectId?: string) {
  return listReminderRecords(projectId)
}

export function listUpcomingReminders(): ReturnType<typeof listPendingRemindersDueBy> {
  const today = new Date()
  today.setDate(today.getDate() + 7)
  const until = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return listPendingRemindersDueBy(until)
}

export function createReminder(input: CreateReminderInput): string {
  const title = input.title.trim()
  if (!title) throw new Error('عنوان یادآور الزامی است.')
  if (!isValidIsoDate(input.dueDate)) throw new Error('تاریخ یادآور معتبر نیست.')
  if (input.dueTime && !TIME_PATTERN.test(input.dueTime)) throw new Error('ساعت یادآور معتبر نیست.')
  if (!PRIORITIES.has(input.priority)) throw new Error('اولویت یادآور معتبر نیست.')
  if (input.description && input.description.length > 2000) {
    throw new Error('توضیحات یادآور نمی‌تواند بیشتر از ۲۰۰۰ نویسه باشد.')
  }
  if (input.projectId) {
    const project = getProjectById(input.projectId)
    if (!project || project.deletedAt) throw new Error('پروژه‌ی انتخاب‌شده در دسترس نیست.')
  }

  return createReminderRecord({ ...input, title })
}

export function updateReminderStatus(id: string, status: ReminderStatus): void {
  if (!id.trim()) throw new Error('یادآور نامعتبر است.')
  if (!STATUSES.has(status)) throw new Error('وضعیت یادآور معتبر نیست.')
  updateReminderStatusRecord(id, status)
}
