import { randomUUID } from 'crypto'
import { and, desc, eq } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { timeline } from '../database/schema'
import { getProjectById } from '../database/repositories/projects'
import {
  createProfessionalFee as createProfessionalFeeRecord,
  deleteProfessionalFee as deleteProfessionalFeeRecord,
  listAllProfessionalFees,
  listProfessionalFeesByProject,
  updateProfessionalFee as updateProfessionalFeeRecord,
  type FeeType,
  type UpdateProfessionalFeeInput
} from '../database/repositories/professionalFees'

export type { FeeType, UpdateProfessionalFeeInput }

const FEE_TYPE_LABELS: Record<FeeType, string> = { checker: 'چکر', stamper: 'مهر' }

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export interface UpdateProfessionalFeeRequest extends UpdateProfessionalFeeInput {
  settlementDateOnly?: boolean
}

export function listProfessionalFees(projectId: string) {
  return listProfessionalFeesByProject(projectId)
}

/** جمع دستمزد مهرِ تسویه‌شده‌ی یک پروژه (برای کسر از سهم خالص دفتر) */
export function getStamperFeeTotal(projectId: string): number {
  return listProfessionalFeesByProject(projectId)
    .filter((f) => f.feeType === 'stamper' && f.settled)
    .reduce((sum, f) => sum + f.amountDue, 0)
}

/** مجموع مبالغ پرداخت‌شده‌ی دستمزد مهر */
export function getStamperFeesPaidTotal(): number {
  return listAllProfessionalFees()
    .filter((fee) => fee.feeType === 'stamper')
    .reduce((sum, fee) => sum + fee.amountPaid, 0)
}

function getLocalDatePart(value: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function getStamperFeesPaidByYear(): Array<{ year: number; total: number }> {
  const totals = new Map<number, number>()
  for (const fee of listAllProfessionalFees()) {
    if (fee.feeType !== 'stamper' || fee.amountPaid <= 0) continue
    const paidDate = getLocalDatePart(fee.settledAt ?? fee.updatedAt)
    if (!paidDate) continue
    const [year, month, day] = paidDate.split('-').map(Number)
    if (!year || !month || !day) continue
    const date = new Date(Date.UTC(year, month - 1, day))
    if (
      Number.isNaN(date.getTime()) ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) continue
    const jalaliYear = Number(
      new Intl.DateTimeFormat('en-u-ca-persian', { year: 'numeric', timeZone: 'UTC' })
        .formatToParts(date)
        .find((part) => part.type === 'year')?.value
    )
    if (!Number.isSafeInteger(jalaliYear)) continue
    totals.set(jalaliYear, (totals.get(jalaliYear) ?? 0) + fee.amountPaid)
  }
  return [...totals].map(([year, total]) => ({ year, total }))
}

export function getStamperFeesPaidByMonth(): Array<{ month: string; total: number }> {
  const totals = new Map<string, number>()
  for (const fee of listAllProfessionalFees()) {
    if (fee.feeType !== 'stamper' || fee.amountPaid <= 0) continue
    const paidDate = getLocalDatePart(fee.settledAt ?? fee.updatedAt)
    if (!paidDate) continue
    const [year, month, day] = paidDate.split('-').map(Number)
    if (!year || !month || !day) continue
    const date = new Date(Date.UTC(year, month - 1, day))
    if (
      Number.isNaN(date.getTime()) ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) continue
    const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
      year: 'numeric',
      month: 'numeric',
      timeZone: 'UTC'
    }).formatToParts(date)
    const jalaliYear = Number(parts.find((part) => part.type === 'year')?.value)
    const jalaliMonth = Number(parts.find((part) => part.type === 'month')?.value)
    if (!Number.isSafeInteger(jalaliYear) || !Number.isSafeInteger(jalaliMonth)) continue
    const key = `${jalaliYear}-${String(jalaliMonth).padStart(2, '0')}`
    totals.set(key, (totals.get(key) ?? 0) + fee.amountPaid)
  }
  return [...totals].map(([month, total]) => ({ month, total }))
}

export interface CreateProfessionalFeeRequest {
  projectId: string
  feeType: FeeType
  personName: string
  description?: string
  amount?: number
  ratePerSquareMeter?: number
}

/** اگه نرخ به ازای متر مربع داده بشه، مبلغ نهایی در Backend از روی متراژ پروژه محاسبه (Snapshot) می‌شه */
export function createProfessionalFee(input: CreateProfessionalFeeRequest): string {
  if (input.feeType !== 'checker' && input.feeType !== 'stamper') {
    throw new Error('نوع دستمزد معتبر نیست.')
  }
  const personName = input.personName.trim()
  if (!personName) throw new Error('نام دریافت‌کننده‌ی دستمزد الزامی است.')
  const project = getProjectById(input.projectId)
  if (!project || project.deletedAt) throw new Error('پروژه‌ی انتخاب‌شده در دسترس نیست.')

  let amountDue: number
  let description = input.description

  if (input.ratePerSquareMeter != null) {
    const area = project.initialArea
    if (area == null || !Number.isFinite(area) || area <= 0) {
      throw new Error('برای محاسبه بر اساس متراژ، اول متراژ پروژه باید در تب کلیات ثبت بشه.')
    }
    if (!Number.isFinite(input.ratePerSquareMeter) || input.ratePerSquareMeter <= 0) {
      throw new Error('نرخ دستمزد باید عددی بزرگ‌تر از صفر باشد.')
    }
    amountDue = Math.round(input.ratePerSquareMeter * area)
    if (!Number.isSafeInteger(amountDue) || amountDue <= 0) {
      throw new Error('مبلغ محاسبه‌شده‌ی دستمزد معتبر نیست.')
    }
    const rateNote = `${input.ratePerSquareMeter.toLocaleString('en-US')} تومان × ${area} متر`
    description = description ? `${description} (${rateNote})` : rateNote
  } else {
    amountDue = input.amount ?? 0
    if (!Number.isSafeInteger(amountDue) || amountDue <= 0) {
      throw new Error('مبلغ دستمزد باید عدد صحیح و بزرگ‌تر از صفر باشد.')
    }
  }

  const id = createProfessionalFeeRecord({
    projectId: input.projectId,
    feeType: input.feeType,
    personName,
    amountDue,
    description
  })

  getDatabase()
    .insert(timeline)
    .values({
      id: randomUUID(),
      projectId: input.projectId,
      eventType: 'professional_fee_added',
      title: `دستمزد ${FEE_TYPE_LABELS[input.feeType]} ثبت شد`,
      description: `${personName} - ${amountDue.toLocaleString('en-US')} تومان`,
      eventDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    })
    .run()

  return id
}

export function updateProfessionalFee(
  id: string,
  projectId: string,
  personName: string,
  feeType: FeeType,
  input: UpdateProfessionalFeeRequest
): void {
  const { settlementDateOnly = false, ...feeUpdate } = input
  const db = getDatabase()
  const currentFee = listProfessionalFeesByProject(projectId).find((fee) => fee.id === id)
  if (!currentFee) throw new Error('دستمزد موردنظر پیدا نشد.')
  if (currentFee.feeType !== feeType) throw new Error('نوع دستمزد با رکورد انتخاب‌شده هم‌خوانی ندارد.')

  if (feeUpdate.amountPaid !== undefined &&
      (!Number.isSafeInteger(feeUpdate.amountPaid) || feeUpdate.amountPaid < 0 || feeUpdate.amountPaid > currentFee.amountDue)) {
    throw new Error('مبلغ پرداخت‌شده باید بین صفر و مبلغ دستمزد باشد.')
  }
  if (feeUpdate.settledAt && !isValidIsoDate(feeUpdate.settledAt.slice(0, 10))) {
    throw new Error('تاریخ تسویه معتبر نیست.')
  }
  if (feeUpdate.settled === true && !feeUpdate.settledAt) {
    throw new Error('برای ثبت تسویه، تاریخ تسویه الزامی است.')
  }

  const normalizedUpdate = feeUpdate.settled === false
    ? { ...feeUpdate, amountPaid: 0, settledAt: null }
    : feeUpdate.settled === true
      ? { ...feeUpdate, amountPaid: currentFee.amountDue }
      : feeUpdate

  if (settlementDateOnly) {
    if (!currentFee.settled || !currentFee.settledAt || !normalizedUpdate.settledAt) {
      throw new Error('برای ویرایش تاریخ، دستمزد باید تسویه شده باشد.')
    }
  }

  updateProfessionalFeeRecord(id, normalizedUpdate)
  if (settlementDateOnly) {
    const settledAt = normalizedUpdate.settledAt
    if (!settledAt) throw new Error('تاریخ تسویه معتبر نیست.')
    const title = `دستمزد ${FEE_TYPE_LABELS[feeType]} تسویه شد`
    const matchingEvents = db
      .select()
      .from(timeline)
      .where(
        and(
          eq(timeline.projectId, projectId),
          eq(timeline.eventType, 'professional_fee_settled'),
          eq(timeline.title, title),
          eq(timeline.description, personName)
        )
      )
      .orderBy(desc(timeline.createdAt))
      .all()
    const settlementEvent =
      matchingEvents.find((event) => event.metadata === JSON.stringify({ professionalFeeId: id })) ??
      matchingEvents.find((event) => event.eventDate === currentFee.settledAt?.slice(0, 10))

    if (settlementEvent) {
      db.update(timeline)
        .set({
          eventDate: settledAt.slice(0, 10),
          metadata: JSON.stringify({ professionalFeeId: id })
        })
        .where(eq(timeline.id, settlementEvent.id))
        .run()
    }
    return
  }

  db
    .insert(timeline)
    .values({
      id: randomUUID(),
      projectId,
      eventType: 'professional_fee_settled',
      title: normalizedUpdate.settled
        ? `دستمزد ${FEE_TYPE_LABELS[feeType]} تسویه شد`
        : `تسویه‌ی دستمزد ${FEE_TYPE_LABELS[feeType]} لغو شد`,
      description: personName,
      eventDate: normalizedUpdate.settled && normalizedUpdate.settledAt
        ? normalizedUpdate.settledAt.slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      metadata: JSON.stringify({ professionalFeeId: id }),
      createdAt: new Date().toISOString()
    })
    .run()
}

export function deleteProfessionalFee(id: string): void {
  deleteProfessionalFeeRecord(id)
}
