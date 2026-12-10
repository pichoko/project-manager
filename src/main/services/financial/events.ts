// Records validated financial changes and keeps their timeline entries in sync.
import { randomUUID } from 'crypto'
import { and, eq } from 'drizzle-orm'
import { getDatabase } from '../../database/client'
import {
  createFinancialEvent as createFinancialEventRecord,
  listFinancialEventsByProject,
  updateFinancialEvent as updateFinancialEventRecord,
  type FinancialEventType
} from '../../database/repositories/financialEvents'
import { timeline } from '../../database/schema'
import { computeFinancialSummary } from './summary'

const EVENT_TITLES: Record<FinancialEventType, string> = {
  estimate: 'برآورد قیمتی ثبت شد',
  discount: 'تخفیف اعمال شد',
  payment: 'پرداخت ثبت شد',
  refund: 'استرداد وجه ثبت شد'
}

export interface CreateFinancialEventRequest {
  projectId: string
  eventType: FinancialEventType
  eventDate: string
  description?: string
  paymentMethodId?: string
  referenceNumber?: string
  // برای estimate/payment/refund و تخفیف با نوع «مبلغ ثابت»:
  amount?: number
  // فقط برای تخفیف با نوع «درصد»:
  discountMode?: 'fixed' | 'percent'
  percent?: number
  replaceEventId?: string
}

/**
 * اگه تخفیف از نوع «درصد» باشه، مبلغ نهایی این‌جا (در Backend، نه در رابط کاربری) محاسبه
 * و Snapshot می‌شه - طبق همون اصل Tariff Snapshot در Blueprint: تغییرات آینده‌ی برآورد
 * نباید محاسبات گذشته رو عوض کنه.
 */
export function createFinancialEvent(input: CreateFinancialEventRequest): string {
  let amount: number
  let discountPercent: number | undefined
  let baseAmount: number | undefined

  if (input.eventType === 'discount' && input.discountMode === 'percent') {
    if (
      input.percent === undefined ||
      !Number.isFinite(input.percent) ||
      input.percent <= 0 ||
      input.percent > 100
    ) {
      throw new Error('درصد تخفیف باید بیشتر از صفر و حداکثر ۱۰۰ باشد.')
    }
    const summary = computeFinancialSummary(input.projectId)
    baseAmount = summary.estimateTotal
    discountPercent = input.percent
    amount = Math.round((discountPercent / 100) * baseAmount)
  } else {
    amount = input.amount ?? 0
  }

  const financialEventInput = {
    projectId: input.projectId,
    eventType: input.eventType,
    amount,
    discountPercent,
    baseAmount,
    eventDate: input.eventDate,
    paymentMethodId: input.eventType === 'payment' ? input.paymentMethodId : undefined,
    referenceNumber: input.referenceNumber,
    description: input.description
  }

  if (input.replaceEventId) {
    if (input.eventType === 'refund') {
      throw new Error('استرداد باید به‌صورت رویداد جدا ثبت شود.')
    }
    const previousEvent = listFinancialEventsByProject(input.projectId)
      .find((event) => event.id === input.replaceEventId)
    if (!previousEvent || previousEvent.eventType !== input.eventType) {
      throw new Error('رویداد مالی جایگزین‌شونده معتبر نیست.')
    }
    updateFinancialEventRecord(input.replaceEventId, financialEventInput)

    const db = getDatabase()
    const timelineEvents = db
      .select({ id: timeline.id, metadata: timeline.metadata })
      .from(timeline)
      .where(and(eq(timeline.projectId, input.projectId), eq(timeline.eventType, input.eventType)))
      .all()
    const timelineEntry = timelineEvents.find(({ metadata }) =>
      metadata?.includes(`"financialEventId":"${input.replaceEventId}"`)
    )
    if (timelineEntry) {
      db.update(timeline)
        .set({
          eventDate: input.eventDate,
          description: input.description ?? null,
          metadata: JSON.stringify({ financialEventId: input.replaceEventId, amount, discountPercent, baseAmount })
        })
        .where(eq(timeline.id, timelineEntry.id))
        .run()
    }
    return input.replaceEventId
  }

  const id = createFinancialEventRecord(financialEventInput)

  // طبق EG-12: تمام Eventهای مالی باید در Timeline هم ثبت بشن
  const db = getDatabase()
  db.insert(timeline)
    .values({
      id: randomUUID(),
      projectId: input.projectId,
      eventType: input.eventType,
      title: EVENT_TITLES[input.eventType],
      description: input.description ?? null,
      eventDate: input.eventDate,
      metadata: JSON.stringify({ financialEventId: id, amount, discountPercent, baseAmount }),
      createdAt: new Date().toISOString()
    })
    .run()

  return id
}
