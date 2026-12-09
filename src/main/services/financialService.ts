import { randomUUID } from 'crypto'
import { and, eq } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { listProjects } from '../database/repositories/projects'
import { timeline } from '../database/schema'
import {
  createFinancialEvent as createFinancialEventRecord,
  listAllPaymentEvents,
  listFinancialEventsByProject,
  updateFinancialEvent as updateFinancialEventRecord,
  type FinancialEventType
} from '../database/repositories/financialEvents'
import {
  getStamperFeeTotal,
  getStamperFeesPaidByMonth,
  getStamperFeesPaidByYear,
  getStamperFeesPaidTotal
} from './professionalFeeService'

export type { FinancialEventType }

const EVENT_TITLES: Record<FinancialEventType, string> = {
  estimate: 'برآورد قیمتی ثبت شد',
  discount: 'تخفیف اعمال شد',
  payment: 'پرداخت ثبت شد',
  refund: 'استرداد وجه ثبت شد'
}

export interface FinancialSummary {
  estimateTotal: number
  discountTotal: number
  recordedDiscountTotal: number
  discountAdjustment: number
  contractAmount: number
  totalPayments: number
  balance: number
  stamperFeeTotal: number
  netOfficeShare: number
}

/**
 * طبق توضیح کاربر: «برآورد قیمتی» شامل ۱۰۰٪ مبلغ پروژه‌ست، و «مبلغ قرارداد» ممکنه به‌خاطر
 * تخفیف کمتر از برآورد باشه (مثلاً ۷۵٪ برآورد). این عدد هیچ‌وقت ذخیره نمی‌شه، همیشه لحظه‌ای
 * از روی رویدادهای مالی محاسبه می‌شه.
 */
export function computeFinancialSummary(projectId: string): FinancialSummary {
  const events = listFinancialEventsByProject(projectId)
  let estimateTotal = 0
  let latestEstimateCreatedAt = ''
  let discountTotal = 0
  let totalPayments = 0

  for (const event of events) {
    switch (event.eventType) {
      case 'estimate':
        // برآورد جدید جایگزین قبلی می‌شه (نه جمع): آخرین زمان ثبت واقعی معتبره.
        // برآوردهای قبلی همچنان در تاریخچه‌ی مالی به‌عنوان سابقه می‌مونن.
        if (event.createdAt >= latestEstimateCreatedAt) {
          latestEstimateCreatedAt = event.createdAt
          estimateTotal = event.amount
        }
        break
      case 'discount':
        discountTotal += event.amount
        break
      case 'payment':
        totalPayments += event.amount
        break
      case 'refund':
        totalPayments -= event.amount
        break
    }
  }

  const recordedDiscountTotal = discountTotal
  const maximumDiscount = Math.max(0, Math.min(estimateTotal, estimateTotal - totalPayments))
  discountTotal = Math.min(recordedDiscountTotal, maximumDiscount)
  const discountAdjustment = recordedDiscountTotal - discountTotal
  const contractAmount = Math.max(0, estimateTotal - discountTotal)
  const stamperFeeTotal = getStamperFeeTotal(projectId)
  return {
    estimateTotal,
    discountTotal,
    recordedDiscountTotal,
    discountAdjustment,
    contractAmount,
    totalPayments,
    balance: Math.max(0, contractAmount - totalPayments),
    stamperFeeTotal,
    netOfficeShare: contractAmount - stamperFeeTotal
  }
}

export function listFinancialEvents(projectId: string) {
  return listFinancialEventsByProject(projectId)
}

export function listPaymentEventsForReport() {
  return listAllPaymentEvents()
}

export function getProjectFinancialReport() {
  return listProjects().map((project) => {
    const summary = computeFinancialSummary(project.id)
    return {
      projectId: project.id,
      contractAmount: summary.contractAmount,
      totalReceived: summary.totalPayments,
      balance: summary.balance
    }
  })
}

export interface PaymentsAnalytics {
  totalReceived: number
  totalRefunded: number
  stamperFeesPaid: number
  netReceived: number
  projectBalance: number
  yearlyNetReceived: Array<{ year: number; total: number }>
  recentPaidProjects: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    lastPaymentDate: string
    lastPaymentAmount: number
  }>
  monthly: Array<{
    month: string
    received: number
    refunded: number
    stamperFees: number
    net: number
    paidProjects: Array<{
      projectId: string
      projectNumber: string
      projectName: string | null
      ownerName: string
      totalPaid: number
    }>
  }>
  receivableInterestRate: number
  receivableInterestTotal: number
  receivableInterestByProject: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    balance: number
    interest: number
  }>
  paymentMethods: Array<{ name: string; total: number }>
  outstandingProjects: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    balance: number
  }>
  outstandingByReferrer: OutstandingByReferrer[]
  refundsByProject: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    totalRefunded: number
    refundCount: number
  }>
}

export interface OutstandingProject {
  projectId: string
  projectNumber: string
  projectName: string | null
  ownerName: string
  referrerName: string
  balance: number
  createdAt?: string
}

export interface OutstandingByReferrer {
  referrerName: string
  balance: number
  projectCount: number
  projects: Array<Omit<OutstandingProject, 'referrerName'>>
}

type PaymentReportEvent = ReturnType<typeof listAllPaymentEvents>[number]

export interface PaymentTotalsSummary {
  totalReceived: number
  totalRefunded: number
  stamperFeesPaid: number
  netReceived: number
}

export function getPaymentTotalsSummary(
  events: PaymentReportEvent[] = listAllPaymentEvents()
): PaymentTotalsSummary {
  let totalReceived = 0
  let totalRefunded = 0
  for (const event of events) {
    if (event.eventType === 'payment') totalReceived += event.amount
    else totalRefunded += event.amount
  }

  const stamperFeesPaid = getStamperFeesPaidTotal()
  return {
    totalReceived,
    totalRefunded,
    stamperFeesPaid,
    netReceived: totalReceived - totalRefunded - stamperFeesPaid
  }
}

function daysBetween(start: string, end: string): number {
  const startTime = Date.parse(`${start.slice(0, 10)}T00:00:00Z`)
  const endTime = Date.parse(`${end.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) return 0
  if (new Date(startTime).toISOString().slice(0, 10) !== start.slice(0, 10)) return 0
  if (new Date(endTime).toISOString().slice(0, 10) !== end.slice(0, 10)) return 0
  return Math.max(0, Math.floor((endTime - startTime) / 86_400_000))
}

function calculateReceivableInterest(
  projectId: string,
  annualRate: number,
  asOfDate: string
): number {
  const events = listFinancialEventsByProject(projectId)
    .filter((event) => ['estimate', 'discount', 'payment', 'refund'].includes(event.eventType))
    .filter((event) => {
      const eventDate = event.eventDate.slice(0, 10)
      return /^\d{4}-\d{2}-\d{2}$/.test(eventDate) && eventDate <= asOfDate
    })
    .sort((left, right) =>
      left.eventDate.localeCompare(right.eventDate) || left.createdAt.localeCompare(right.createdAt)
    )
  let estimate = 0
  let discounts = 0
  let received = 0
  let balance = 0
  let accrued = 0
  let cursor: string | null = null
  const dailyRate = annualRate / 100 / 365

  for (const event of events) {
    const eventDate = event.eventDate.slice(0, 10)
    if (cursor) accrued += Math.max(balance, 0) * dailyRate * daysBetween(cursor, eventDate)

    switch (event.eventType) {
      case 'estimate':
        estimate = event.amount
        break
      case 'discount':
        discounts += event.amount
        break
      case 'payment':
        received += event.amount
        break
      case 'refund':
        received -= event.amount
        break
    }
    balance = estimate - discounts - received
    cursor = eventDate
  }

  if (cursor) accrued += Math.max(balance, 0) * dailyRate * daysBetween(cursor, asOfDate)
  return Math.max(0, accrued)
}

export function groupOutstandingByReferrer(projects: OutstandingProject[]): OutstandingByReferrer[] {
  const groups = new Map<string, OutstandingByReferrer>()
  for (const project of projects) {
    const referrerName = project.referrerName.trim() || 'بدون ارجاع‌دهنده'
    const group = groups.get(referrerName) ?? {
      referrerName,
      balance: 0,
      projectCount: 0,
      projects: []
    }
    group.balance += project.balance
    group.projectCount += 1
    group.projects.push({
      projectId: project.projectId,
      projectNumber: project.projectNumber,
      projectName: project.projectName,
      ownerName: project.ownerName,
      balance: project.balance,
      ...(project.createdAt ? { createdAt: project.createdAt } : {})
    })
    groups.set(referrerName, group)
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      projects: group.projects.sort((left, right) => right.balance - left.balance)
    }))
    .sort((left, right) => right.balance - left.balance)
}

function getJalaliMonthKey(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number)
  const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
    year: 'numeric',
    month: 'numeric',
    timeZone: 'UTC'
  }).formatToParts(new Date(Date.UTC(year, month - 1, day)))
  const jalaliYear = Number(parts.find((part) => part.type === 'year')?.value)
  const jalaliMonth = Number(parts.find((part) => part.type === 'month')?.value)
  return `${jalaliYear}-${String(jalaliMonth).padStart(2, '0')}`
}

function getLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function getPaymentsAnalytics(annualRate = 30): PaymentsAnalytics {
  if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > 1000) {
    throw new Error('نرخ سالانه باید بین صفر تا ۱۰۰۰ درصد باشد.')
  }
  const events = listAllPaymentEvents()
  const totals = getPaymentTotalsSummary(events)
  const today = getJalaliMonthKey(getLocalIsoDate(new Date())).split('-').map(Number)
  const months = Array.from({ length: 24 }, (_, index) => {
    let year = today[0]
    let month = today[1] - 23 + index
    while (month < 1) {
      month += 12
      year -= 1
    }
    while (month > 12) {
      month -= 12
      year += 1
    }
    return {
      month: `${year}-${String(month).padStart(2, '0')}`,
      received: 0,
      refunded: 0,
      stamperFees: 0,
      net: 0,
      paidProjects: [] as PaymentsAnalytics['monthly'][number]['paidProjects']
    }
  })
  const monthByKey = new Map(months.map((month) => [month.month, month]))
  const methodTotals = new Map<string, number>()
  const yearlyTotals = new Map<number, number>()
  const refundedProjects = new Map<string, PaymentsAnalytics['refundsByProject'][number]>()
  const recentPaidProjects = new Map<string, PaymentsAnalytics['recentPaidProjects'][number]>()

  for (const event of events) {
    if (event.eventType === 'payment') {
      const methodName = event.paymentMethodName ?? 'بدون روش ثبت‌شده'
      methodTotals.set(methodName, (methodTotals.get(methodName) ?? 0) + event.amount)

      const paymentDate = event.eventDate.slice(0, 10)
      const recentProject = recentPaidProjects.get(event.projectId)
      if (!recentProject || paymentDate > recentProject.lastPaymentDate) {
        recentPaidProjects.set(event.projectId, {
          projectId: event.projectId,
          projectNumber: event.projectNumber,
          projectName: event.projectName,
          ownerName: event.ownerName,
          lastPaymentDate: paymentDate,
          lastPaymentAmount: event.amount
        })
      } else if (paymentDate === recentProject.lastPaymentDate) {
        recentProject.lastPaymentAmount += event.amount
      }
    } else {
      const refundedProject = refundedProjects.get(event.projectId) ?? {
        projectId: event.projectId,
        projectNumber: event.projectNumber,
        projectName: event.projectName,
        ownerName: event.ownerName,
        totalRefunded: 0,
        refundCount: 0
      }
      refundedProject.totalRefunded += event.amount
      refundedProject.refundCount += 1
      refundedProjects.set(event.projectId, refundedProject)
    }

    const monthKey = getJalaliMonthKey(event.eventDate)
    const month = monthByKey.get(monthKey)
    if (month) {
      if (event.eventType === 'payment') {
        month.received += event.amount
        const existing = month.paidProjects.find((project) => project.projectId === event.projectId)
        if (existing) existing.totalPaid += event.amount
        else month.paidProjects.push({
          projectId: event.projectId,
          projectNumber: event.projectNumber,
          projectName: event.projectName,
          ownerName: event.ownerName,
          totalPaid: event.amount
        })
      } else {
        month.refunded += event.amount
      }
      month.net = month.received - month.refunded
    }

    const year = Number(monthKey.slice(0, 4))
    yearlyTotals.set(year, (yearlyTotals.get(year) ?? 0) + (event.eventType === 'payment' ? event.amount : -event.amount))
  }

  for (const fee of getStamperFeesPaidByYear()) {
    yearlyTotals.set(fee.year, (yearlyTotals.get(fee.year) ?? 0) - fee.total)
  }
  for (const fee of getStamperFeesPaidByMonth()) {
    const month = monthByKey.get(fee.month)
    if (month) {
      month.stamperFees = fee.total
      month.net -= fee.total
    }
  }
  const projects = listProjects()
  const projectBalances = projects.map((project) => ({
    projectId: project.id,
    projectNumber: project.projectNumber,
    projectName: project.projectName,
    ownerName: project.ownerName,
    referrerName: project.referrerName?.trim() || 'بدون ارجاع‌دهنده',
    balance: computeFinancialSummary(project.id).balance,
    createdAt: project.createdAt
  }))
  const outstandingProjects = projectBalances
    .filter((project) => project.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 10)
  const asOfDate = getLocalIsoDate(new Date())
  const receivableInterestByProject = projects
    .map((project) => {
      const balance = computeFinancialSummary(project.id).balance
      return {
        projectId: project.id,
        projectNumber: project.projectNumber,
        projectName: project.projectName,
        ownerName: project.ownerName,
        balance,
        interest: calculateReceivableInterest(project.id, annualRate, asOfDate)
      }
    })
    .filter((project) => project.balance > 0)
    .sort((left, right) => right.interest - left.interest)

  return {
    ...totals,
    projectBalance: projectBalances.reduce((total, project) => total + project.balance, 0),
    yearlyNetReceived: [...yearlyTotals]
      .map(([year, total]) => ({ year, total }))
      .sort((left, right) => right.year - left.year),
    recentPaidProjects: [...recentPaidProjects.values()]
      .sort((left, right) =>
        right.lastPaymentDate.localeCompare(left.lastPaymentDate) ||
        right.lastPaymentAmount - left.lastPaymentAmount ||
        left.projectNumber.localeCompare(right.projectNumber)
      )
      .slice(0, 5),
    monthly: months,
    receivableInterestRate: annualRate,
    receivableInterestTotal: Math.round(
      receivableInterestByProject.reduce((total, project) => total + project.interest, 0)
    ),
    receivableInterestByProject,
    paymentMethods: [...methodTotals]
      .map(([name, total]) => ({ name, total }))
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total),
    outstandingProjects,
    outstandingByReferrer: groupOutstandingByReferrer(projectBalances.filter((project) => project.balance > 0)),
    refundsByProject: [...refundedProjects.values()].sort((left, right) => right.totalRefunded - left.totalRefunded)
  }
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
