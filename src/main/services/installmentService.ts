import { randomUUID } from 'crypto'
import { and, asc, eq, isNull, lte } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { financialEvents, paymentInstallments, projects, timeline } from '../database/schema'

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export interface CreateInstallmentInput {
  projectId: string
  title: string
  amount: number
  dueDate: string
}

export function listInstallments(projectId: string) {
  return getDatabase()
    .select()
    .from(paymentInstallments)
    .where(eq(paymentInstallments.projectId, projectId))
    .orderBy(asc(paymentInstallments.dueDate))
    .all()
}

export function listUpcomingInstallments(daysAhead = 7) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const cutoff = new Date(today)
  cutoff.setDate(cutoff.getDate() + daysAhead)
  const isoDate = (date: Date): string =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

  return getDatabase()
    .select({
      id: paymentInstallments.id,
      projectId: paymentInstallments.projectId,
      projectNumber: projects.projectNumber,
      projectName: projects.projectName,
      ownerName: projects.ownerName,
      title: paymentInstallments.title,
      amount: paymentInstallments.amount,
      dueDate: paymentInstallments.dueDate
    })
    .from(paymentInstallments)
    .innerJoin(projects, eq(paymentInstallments.projectId, projects.id))
    .where(
      and(
        eq(paymentInstallments.status, 'planned'),
        isNull(projects.deletedAt),
        lte(paymentInstallments.dueDate, isoDate(cutoff))
      )
    )
    .orderBy(asc(paymentInstallments.dueDate))
    .all()
}

export function createInstallment(input: CreateInstallmentInput): string {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('مبلغ قسط باید عدد صحیح و بزرگ‌تر از صفر باشد.')
  }
  if (!input.title.trim()) throw new Error('عنوان قسط الزامی است.')
  if (!isValidIsoDate(input.dueDate)) {
    throw new Error('تاریخ سررسید معتبر نیست.')
  }

  const db = getDatabase()
  const project = db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, input.projectId), isNull(projects.deletedAt)))
    .get()
  if (!project) throw new Error('پروژه‌ی فعال یافت نشد.')

  const id = randomUUID()
  db.insert(paymentInstallments)
    .values({
      id,
      projectId: input.projectId,
      title: input.title.trim(),
      amount: input.amount,
      dueDate: input.dueDate,
      createdAt: new Date().toISOString()
    })
    .run()
  return id
}

export function settleInstallment(
  installmentId: string,
  input: { eventDate: string; paymentMethodId?: string }
): void {
  if (!isValidIsoDate(input.eventDate)) {
    throw new Error('تاریخ پرداخت معتبر نیست.')
  }

  const db = getDatabase()
  const now = new Date().toISOString()
  db.transaction((tx) => {
    const installment = tx
      .select()
      .from(paymentInstallments)
      .where(eq(paymentInstallments.id, installmentId))
      .get()
    if (!installment) throw new Error('قسط یافت نشد.')
    if (installment.status !== 'planned') throw new Error('این قسط دیگر قابل تسویه نیست.')

    const financialEventId = randomUUID()
    tx.insert(financialEvents)
      .values({
        id: financialEventId,
        projectId: installment.projectId,
        eventType: 'payment',
        amount: installment.amount,
        eventDate: input.eventDate,
        paymentMethodId: input.paymentMethodId ?? null,
        description: `تسویه قسط: ${installment.title}`,
        createdAt: now
      })
      .run()

    tx.update(paymentInstallments)
      .set({ status: 'paid', financialEventId, paidAt: input.eventDate })
      .where(and(eq(paymentInstallments.id, installmentId), eq(paymentInstallments.status, 'planned')))
      .run()

    tx.insert(timeline)
      .values({
        id: randomUUID(),
        projectId: installment.projectId,
        eventType: 'installment_paid',
        title: 'قسط تسویه شد',
        description: `${installment.title} · ${installment.amount.toLocaleString('fa-IR')} تومان`,
        eventDate: input.eventDate,
        metadata: JSON.stringify({ installmentId, financialEventId }),
        createdAt: now
      })
      .run()
  })
}

export function cancelInstallment(installmentId: string): void {
  const db = getDatabase()
  const now = new Date().toISOString()
  db.transaction((tx) => {
    const installment = tx
      .select()
      .from(paymentInstallments)
      .where(and(eq(paymentInstallments.id, installmentId), eq(paymentInstallments.status, 'planned')))
      .get()
    if (!installment) throw new Error('قسط برنامه‌ریزی‌شده‌ای برای لغو پیدا نشد.')
    tx.update(paymentInstallments)
      .set({ status: 'cancelled' })
      .where(eq(paymentInstallments.id, installmentId))
      .run()
    tx.insert(timeline)
      .values({
        id: randomUUID(),
        projectId: installment.projectId,
        eventType: 'installment_cancelled',
        title: 'قسط لغو شد',
        description: installment.title,
        eventDate: now,
        metadata: JSON.stringify({ installmentId }),
        createdAt: now
      })
      .run()
  })
}
