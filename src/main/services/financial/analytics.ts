// Aggregates payment events into chart/report data and calculates receivable interest.
import { listProjects } from '../../database/repositories/projects'
import { listAllPaymentEvents, listFinancialEventsByProject } from '../../database/repositories/financialEvents'
import { getDatabase } from '../../database/client'
import { projectEvents, settings } from '../../database/schema'
import { and, eq, or } from 'drizzle-orm'
import {
  getStamperFeesPaidByMonth,
  getStamperFeesPaidByYear,
  getStamperFeesPaidTotal
} from '../professionalFeeService'
import { computeFinancialSummary } from './summary'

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
  allOutstandingProjects: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    balance: number
    receivableFollowUpPaused: boolean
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
  asOfDate: string,
  startDate: string | null
): number {
  if (!startDate || startDate > asOfDate) return 0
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

  // Apply the balance that existed before each event to the days leading up to that event.
  for (const event of events) {
    const eventDate = event.eventDate.slice(0, 10)
    if (cursor && eventDate > startDate) {
      accrued += Math.max(balance, 0) * dailyRate * daysBetween(
        cursor < startDate ? startDate : cursor,
        eventDate
      )
    }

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

  const accrualCursor = cursor && cursor > startDate ? cursor : startDate
  accrued += Math.max(balance, 0) * dailyRate * daysBetween(accrualCursor, asOfDate)
  return Math.max(0, accrued)
}

function getReceivableInterestStartDates(
  asOfDate: string,
  projectRecords: ReturnType<typeof listProjects>
): Map<string, string> {
  const events = getDatabase()
    .select({
      projectId: projectEvents.projectId,
      eventType: projectEvents.eventType,
      newValue: projectEvents.newValue,
      eventDate: projectEvents.eventDate
    })
    .from(projectEvents)
    .where(or(
      and(eq(projectEvents.eventType, 'status_changed'), eq(projectEvents.newValue, 'منتظر تسویه‌حساب')),
      and(eq(projectEvents.eventType, 'stage_changed'), eq(projectEvents.newValue, 'انتظار برای مهر برجسته'))
    ))
    .all()
  const starts = new Map<string, string>()
  for (const event of events) {
    const date = event.eventDate.slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > asOfDate) continue
    const current = starts.get(event.projectId)
    if (!current || date < current) starts.set(event.projectId, date)
  }

  const milestoneSettings = getDatabase()
    .select({ id: settings.id, category: settings.category, name: settings.name })
    .from(settings)
    .where(or(
      and(eq(settings.category, 'status'), eq(settings.name, 'منتظر تسویه‌حساب')),
      and(eq(settings.category, 'stage'), eq(settings.name, 'انتظار برای مهر برجسته'))
    ))
    .all()
  const waitingSettlementStatusId = milestoneSettings.find(
    (setting) => setting.category === 'status'
  )?.id
  const waitingStamperStageId = milestoneSettings.find(
    (setting) => setting.category === 'stage'
  )?.id
  for (const project of projectRecords) {
    if (starts.has(project.id)) continue
    if (
      project.statusId !== waitingSettlementStatusId &&
      project.stageId !== waitingStamperStageId
    ) continue
    const date = project.createdAt.slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= asOfDate) starts.set(project.id, date)
  }
  return starts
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
  // Chart months are generated oldest-to-newest so every series shares the same 24-month axis.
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
    receivableFollowUpPaused: project.receivableFollowUpPaused,
    createdAt: project.createdAt
  }))
  const allOutstandingProjects = projectBalances
    .filter((project) => project.balance > 0)
    .map((project) => ({
      projectId: project.projectId,
      projectNumber: project.projectNumber,
      projectName: project.projectName,
      ownerName: project.ownerName,
      balance: project.balance,
      receivableFollowUpPaused: project.receivableFollowUpPaused
    }))
    .sort((a, b) => b.balance - a.balance)
  const outstandingProjects = projectBalances
    .filter((project) => project.balance > 0 && !project.receivableFollowUpPaused)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 10)
  const asOfDate = getLocalIsoDate(new Date())
  const interestStartDates = getReceivableInterestStartDates(asOfDate, projects)
  const projectReceivableInterest = projects
    .filter((project) => !project.receivableFollowUpPaused)
    .map((project) => {
      const balance = computeFinancialSummary(project.id).balance
      return {
        projectId: project.id,
        projectNumber: project.projectNumber,
        projectName: project.projectName,
        ownerName: project.ownerName,
        balance,
        interest: calculateReceivableInterest(
          project.id,
          annualRate,
          asOfDate,
          interestStartDates.get(project.id) ?? null
        )
      }
    })
    .filter((project) => project.balance > 0)
    .sort((left, right) => right.interest - left.interest)
  const receivableInterestByProject = projectReceivableInterest
    .filter((project) => Math.round(project.interest) > 0)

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
      projectReceivableInterest.reduce((total, project) => total + project.interest, 0)
    ),
    receivableInterestByProject,
    paymentMethods: [...methodTotals]
      .map(([name, total]) => ({ name, total }))
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total),
    outstandingProjects,
    allOutstandingProjects,
    outstandingByReferrer: groupOutstandingByReferrer(
      projectBalances.filter((project) => project.balance > 0 && !project.receivableFollowUpPaused)
    ),
    refundsByProject: [...refundedProjects.values()].sort((left, right) => right.totalRefunded - left.totalRefunded)
  }
}
