import { randomUUID } from 'crypto'
import { and, asc, eq, isNull, or } from 'drizzle-orm'
import { getDatabase } from '../client'
import { financialEvents, projects, settings } from '../schema'

export type FinancialEventType = 'estimate' | 'discount' | 'payment' | 'refund'

export interface CreateFinancialEventInput {
  projectId: string
  eventType: FinancialEventType
  amount: number
  discountPercent?: number
  baseAmount?: number
  eventDate: string
  paymentMethodId?: string
  referenceNumber?: string
  description?: string
}

export function listFinancialEventsByProject(projectId: string) {
  const db = getDatabase()
  return db
    .select()
    .from(financialEvents)
    .where(eq(financialEvents.projectId, projectId))
    .orderBy(asc(financialEvents.eventDate))
    .all()
}

export function listAllPaymentEvents() {
  return getDatabase()
    .select({
      projectId: financialEvents.projectId,
      projectNumber: projects.projectNumber,
      projectName: projects.projectName,
      ownerName: projects.ownerName,
      eventType: financialEvents.eventType,
      amount: financialEvents.amount,
      eventDate: financialEvents.eventDate,
      paymentMethodId: financialEvents.paymentMethodId,
      paymentMethodName: settings.name
    })
    .from(financialEvents)
    .innerJoin(projects, eq(financialEvents.projectId, projects.id))
    .leftJoin(settings, eq(financialEvents.paymentMethodId, settings.id))
    .where(
      and(
        isNull(projects.deletedAt),
        or(eq(financialEvents.eventType, 'payment'), eq(financialEvents.eventType, 'refund'))
      )
    )
    .orderBy(asc(financialEvents.eventDate))
    .all()
}

export function createFinancialEvent(input: CreateFinancialEventInput): string {
  const db = getDatabase()
  const id = randomUUID()

  db.insert(financialEvents)
    .values({
      id,
      projectId: input.projectId,
      eventType: input.eventType,
      amount: input.amount,
      discountPercent: input.discountPercent ?? null,
      baseAmount: input.baseAmount ?? null,
      eventDate: input.eventDate,
      paymentMethodId: input.paymentMethodId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      description: input.description ?? null,
      createdAt: new Date().toISOString()
    })
    .run()

  return id
}

export function updateFinancialEvent(
  id: string,
  input: CreateFinancialEventInput
): void {
  getDatabase()
    .update(financialEvents)
    .set({
      amount: input.amount,
      discountPercent: input.discountPercent ?? null,
      baseAmount: input.baseAmount ?? null,
      eventDate: input.eventDate,
      paymentMethodId: input.paymentMethodId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      description: input.description ?? null
    })
    .where(eq(financialEvents.id, id))
    .run()
}
