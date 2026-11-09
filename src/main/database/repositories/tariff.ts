import { desc, eq } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { getDatabase } from '../client'
import { tariffRules, tariffVersions } from '../schema'

export function getActiveTariffVersion() {
  const db = getDatabase()
  return db.select().from(tariffVersions).where(eq(tariffVersions.isActive, true)).get()
}

export function listTariffVersions() {
  const db = getDatabase()
  return db.select().from(tariffVersions).orderBy(desc(tariffVersions.year)).all()
}

export interface CreateTariffVersionInput {
  year: number
  title: string
  copyFromVersionId?: string
}

/**
 * نسخه‌ی جدید هیچ‌وقت جای نسخه‌ی قبلی رو نمی‌گیره - همه کنار هم توی سیستم می‌مونن
 * (طبق درخواست کاربر). فقط پرچم isActive جابه‌جا می‌شه تا مشخص باشه پیش‌فرض محاسبه
 * کدومه؛ ولی هر پروژه‌ای می‌تونه موقع محاسبه، هر نسخه‌ای رو صریحاً انتخاب کنه.
 */
export function createTariffVersion(input: CreateTariffVersionInput): string {
  const db = getDatabase()
  if (!Number.isSafeInteger(input.year) || input.year < 1300 || input.year > 1600) {
    throw new Error('سال تعرفه معتبر نیست.')
  }
  const title = input.title.trim()
  if (!title) throw new Error('عنوان نسخه‌ی تعرفه الزامی است.')
  if (db.select().from(tariffVersions).all().some((version) => version.year === input.year)) {
    throw new Error('برای این سال نسخه‌ی تعرفه‌ای وجود دارد.')
  }
  const sourceRules = input.copyFromVersionId
    ? db.select().from(tariffRules).where(eq(tariffRules.tariffVersionId, input.copyFromVersionId)).all()
    : []
  if (input.copyFromVersionId && !db.select().from(tariffVersions).all().some((version) => version.id === input.copyFromVersionId)) {
    throw new Error('نسخه‌ی مبنای کپی پیدا نشد.')
  }
  const id = randomUUID()

  db.transaction((tx) => {
    tx.insert(tariffVersions)
      .values({
        id,
        year: input.year,
        title,
        isActive: false,
        createdAt: new Date().toISOString()
      })
      .run()
    for (const rule of sourceRules) {
      tx.insert(tariffRules)
        .values({
          id: randomUUID(),
          tariffVersionId: id,
          discipline: rule.discipline,
          minFloors: rule.minFloors,
          maxFloors: rule.maxFloors,
          minArea: rule.minArea,
          maxArea: rule.maxArea,
          unitRate: rule.unitRate,
          displayOrder: rule.displayOrder,
          createdAt: new Date().toISOString()
        })
        .run()
    }
  })

  return id
}

export function listTariffRules(tariffVersionId: string) {
  const db = getDatabase()
  return db
    .select()
    .from(tariffRules)
    .where(eq(tariffRules.tariffVersionId, tariffVersionId))
    .all()
}

export interface CreateTariffRuleInput {
  tariffVersionId: string
  discipline: string
  minFloors: number
  maxFloors?: number | null
  minArea: number
  maxArea?: number | null
  unitRate: number
  displayOrder?: number
}

function validateRuleInput(input: CreateTariffRuleInput): void {
  if (!['civil', 'architecture', 'mechanical', 'electrical', 'coordination'].includes(input.discipline)) {
    throw new Error('رشته‌ی تعرفه معتبر نیست.')
  }
  if (!Number.isSafeInteger(input.minFloors) || input.minFloors < 1) {
    throw new Error('حداقل تعداد سقف باید عدد صحیح و مثبت باشد.')
  }
  if (input.maxFloors != null && (!Number.isSafeInteger(input.maxFloors) || input.maxFloors < input.minFloors)) {
    throw new Error('حداکثر تعداد سقف معتبر نیست.')
  }
  if (!Number.isFinite(input.minArea) || input.minArea <= 0) {
    throw new Error('حداقل متراژ باید بزرگ‌تر از صفر باشد.')
  }
  if (input.maxArea != null && (!Number.isFinite(input.maxArea) || input.maxArea < input.minArea)) {
    throw new Error('حداکثر متراژ معتبر نیست.')
  }
  if (!Number.isSafeInteger(input.unitRate) || input.unitRate <= 0) {
    throw new Error('تعرفه باید عدد صحیح و بزرگ‌تر از صفر باشد.')
  }
}

function assertNoOverlappingRule(input: CreateTariffRuleInput, ignoreId?: string): void {
  const rules = getDatabase()
    .select()
    .from(tariffRules)
    .where(eq(tariffRules.tariffVersionId, input.tariffVersionId))
    .all()
  const conflict = rules.find((rule) =>
    rule.id !== ignoreId &&
    rule.discipline === input.discipline &&
    (input.maxFloors == null || rule.minFloors <= input.maxFloors) &&
    (rule.maxFloors == null || input.minFloors <= rule.maxFloors) &&
    (input.maxArea == null || rule.minArea <= input.maxArea) &&
    (rule.maxArea == null || input.minArea <= rule.maxArea)
  )
  if (conflict) throw new Error('بازه‌ی تعرفه با قانون دیگری از همین رشته هم‌پوشانی دارد.')
}

export function createTariffRule(input: CreateTariffRuleInput): string {
  const db = getDatabase()
  validateRuleInput(input)
  if (!db.select().from(tariffVersions).all().some((version) => version.id === input.tariffVersionId)) {
    throw new Error('نسخه‌ی تعرفه پیدا نشد.')
  }
  assertNoOverlappingRule(input)
  const id = randomUUID()
  db.insert(tariffRules)
    .values({
      id,
      tariffVersionId: input.tariffVersionId,
      discipline: input.discipline,
      minFloors: input.minFloors,
      maxFloors: input.maxFloors ?? null,
      minArea: input.minArea,
      maxArea: input.maxArea ?? null,
      unitRate: input.unitRate,
      displayOrder: input.displayOrder ?? 0,
      createdAt: new Date().toISOString()
    })
    .run()
  return id
}

export function updateTariffRule(id: string, input: Partial<CreateTariffRuleInput>): void {
  const db = getDatabase()
  const existing = db.select().from(tariffRules).where(eq(tariffRules.id, id)).get()
  if (!existing) throw new Error('قانون تعرفه پیدا نشد.')
  const updated = { ...existing, ...input }
  const proposed: CreateTariffRuleInput = {
    tariffVersionId: updated.tariffVersionId,
    discipline: updated.discipline,
    minFloors: updated.minFloors,
    maxFloors: updated.maxFloors ?? undefined,
    minArea: updated.minArea,
    maxArea: updated.maxArea ?? undefined,
    unitRate: updated.unitRate,
    displayOrder: updated.displayOrder
  }
  validateRuleInput(proposed)
  if (updated.tariffVersionId !== existing.tariffVersionId) {
    throw new Error('انتقال قانون بین نسخه‌های تعرفه پشتیبانی نمی‌شود.')
  }
  assertNoOverlappingRule(proposed, id)
  db.update(tariffRules).set(input).where(eq(tariffRules.id, id)).run()
}

export function deleteTariffRule(id: string): void {
  const db = getDatabase()
  db.delete(tariffRules).where(eq(tariffRules.id, id)).run()
}

/** فقط همین یکی isActive می‌شه، بقیه غیرفعال - انتخاب کاملاً دستی کاربره */
export function setActiveTariffVersion(id: string): void {
  const db = getDatabase()
  const version = db.select().from(tariffVersions).where(eq(tariffVersions.id, id)).get()
  if (!version) throw new Error('نسخه‌ی تعرفه پیدا نشد.')
  const rules = db.select().from(tariffRules).where(eq(tariffRules.tariffVersionId, id)).all()
  for (let index = 0; index < rules.length; index += 1) {
    const current = rules[index]
    const overlaps = rules.slice(index + 1).some((other) =>
      current.discipline === other.discipline &&
      (current.maxFloors == null || other.minFloors <= current.maxFloors) &&
      (other.maxFloors == null || current.minFloors <= other.maxFloors) &&
      (current.maxArea == null || other.minArea <= current.maxArea) &&
      (other.maxArea == null || current.minArea <= other.maxArea)
    )
    if (overlaps) throw new Error('این نسخه بازه‌های هم‌پوشان دارد؛ پیش از فعال‌سازی تداخل‌ها را اصلاح کنید.')
  }
  db.transaction((tx) => {
    tx.update(tariffVersions).set({ isActive: false }).run()
    tx.update(tariffVersions).set({ isActive: true }).where(eq(tariffVersions.id, id)).run()
  })
}
