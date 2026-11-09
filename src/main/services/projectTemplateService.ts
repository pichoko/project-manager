import { randomUUID } from 'crypto'
import { asc, eq } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { projectTemplates } from '../database/schema'

export interface CreateProjectTemplateInput {
  name: string
  city?: string
  frameTypeId?: string
  initialArea?: number
  floorCount?: number
}

export function listProjectTemplates() {
  return getDatabase().select().from(projectTemplates).orderBy(asc(projectTemplates.name)).all()
}

export function createProjectTemplate(input: CreateProjectTemplateInput): string {
  const name = input.name.trim()
  if (!name || name.length > 100) throw new Error('نام قالب باید بین ۱ تا ۱۰۰ نویسه باشد.')
  if (
    (input.initialArea !== undefined && (!Number.isFinite(input.initialArea) || input.initialArea <= 0)) ||
    (input.floorCount !== undefined && (!Number.isInteger(input.floorCount) || input.floorCount <= 0))
  ) {
    throw new Error('مقادیر متراژ و تعداد طبقات باید بزرگ‌تر از صفر باشند.')
  }
  const id = randomUUID()
  getDatabase()
    .insert(projectTemplates)
    .values({
      id,
      name,
      city: input.city?.trim() || null,
      frameTypeId: input.frameTypeId || null,
      initialArea: input.initialArea ?? null,
      floorCount: input.floorCount ?? null,
      createdAt: new Date().toISOString()
    })
    .run()
  return id
}

export function deleteProjectTemplate(id: string): void {
  const result = getDatabase().delete(projectTemplates).where(eq(projectTemplates.id, id)).run()
  if (result.changes === 0) throw new Error('قالب پروژه پیدا نشد.')
}
