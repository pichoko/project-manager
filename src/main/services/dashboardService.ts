import { and, eq } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { projectEvents, projectStageDurations, settings } from '../database/schema'
import { listProjects } from '../database/repositories/projects'
import { listSettingsByCategory } from '../database/repositories/settings'
import { listUpcomingReminders } from './reminderService'
import {
  computeFinancialSummary,
  getPaymentTotalsSummary,
  groupOutstandingByReferrer,
  type OutstandingByReferrer,
  type OutstandingProject
} from './financialService'
import {
  getCachedHolidayCalendar,
  getHolidayCalendarStatus,
  isHolidayCalendarYearComplete,
  startIranianHolidayCalendarSync,
  type HolidayCalendarStatus
} from './iranianHolidayCalendarService'

interface DashboardStageProjectItem {
  id: string
  projectNumber: string
  projectName: string | null
  ownerName: string
  stageEnteredAt: string
  allowedWorkdays: number | null
  deadlineDate: string | null
  timingStatus: 'unconfigured' | 'calendar_pending' | 'on_track' | 'due_today' | 'overdue'
}

interface DashboardStageFlowItem {
  stageId: string
  stageName: string
  projectCount: number
  dueTodayCount: number
  overdueCount: number
  projects: DashboardStageProjectItem[]
}

export interface ProjectAttentionItem {
  id: string
  projectNumber: string
  ownerName: string
  projectName: string | null
  balance: number
  createdAt: string
}

export interface RecentProjectItem {
  id: string
  projectNumber: string
  ownerName: string
  projectName: string | null
  statusName: string | null
  createdAt: string
}

export interface DashboardData {
  totalProjects: number
  activeProjects: number
  archivedProjects: number
  totalContractAmount: number
  totalReceived: number
  totalRefunded: number
  stamperFeesPaid: number
  netReceived: number
  totalBalance: number
  projectsWithBalanceCount: number
  projectsNeedingAttention: ProjectAttentionItem[]
  outstandingByReferrer: OutstandingByReferrer[]
  activeProjectItems: RecentProjectItem[]
  recentProjects: RecentProjectItem[]
  upcomingReminders: ReturnType<typeof listUpcomingReminders>
  stageFlow: DashboardStageFlowItem[]
  holidayCalendarStatus: HolidayCalendarStatus
}

function dateOnly(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 10)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function isWorkingDay(date: string, holidays: ReadonlyMap<string, boolean>): boolean {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return weekday !== 4 && weekday !== 5 && holidays.get(date) !== true
}

function addWorkingDays(
  startDate: string,
  workdays: number,
  holidays: ReadonlyMap<string, boolean>
): string {
  const [year, month, day] = startDate.split('-').map(Number)
  let date = new Date(Date.UTC(year, month - 1, day))
  let counted = 0
  while (counted < workdays) {
    date = new Date(date.getTime() + 86400000)
    const isoDate = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
    if (isWorkingDay(isoDate, holidays)) counted += 1
  }
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function buildStageFlow(
  projects: ReturnType<typeof listProjects>,
  today: string
): { stageFlow: DashboardStageFlowItem[]; holidayCalendarStatus: HolidayCalendarStatus } {
  const db = getDatabase()
  const stages = db
    .select({ id: settings.id, name: settings.name, displayOrder: settings.displayOrder })
    .from(settings)
    .where(and(eq(settings.category, 'stage'), eq(settings.active, true)))
    .all()
    .sort((left, right) => left.displayOrder - right.displayOrder)
  const durations = db.select().from(projectStageDurations).all()
  const durationByProjectStage = new Map(
    durations.map((duration) => [`${duration.projectId}:${duration.stageId}`, duration.allowedWorkdays])
  )
  const stageEvents = db
    .select({
      projectId: projectEvents.projectId,
      eventDate: projectEvents.eventDate,
      createdAt: projectEvents.createdAt
    })
    .from(projectEvents)
    .where(eq(projectEvents.eventType, 'stage_changed'))
    .all()
  const latestStageDateByProject = new Map<string, { eventDate: string; createdAt: string }>()
  for (const event of stageEvents) {
    const current = latestStageDateByProject.get(event.projectId)
    if (!current || event.createdAt > current.createdAt) {
      latestStageDateByProject.set(event.projectId, event)
    }
  }

  const archived = db
    .select({ id: settings.id })
    .from(settings)
    .where(and(eq(settings.category, 'status'), eq(settings.name, 'آرشیو')))
    .get()
  const activeProjects = projects.filter((project) => !archived || project.statusId !== archived.id)
  const stageYears = new Set<number>()
  const candidates = activeProjects.map((project) => {
    const configured = durationByProjectStage.get(`${project.id}:${project.stageId}`)
    const allowedWorkdays = configured ?? null
    const stageEnteredAt = dateOnly(
      latestStageDateByProject.get(project.id)?.eventDate ?? project.createdAt
    )
    const calendarYears: number[] = []
    if (allowedWorkdays !== null) {
      const maximumCalendarDays = Math.ceil(allowedWorkdays * 1.75 + 7)
      const [year, month, day] = stageEnteredAt.split('-').map(Number)
      const latestDeadline = new Date(
        Date.UTC(year, month - 1, day + maximumCalendarDays)
      )
      const endYear = latestDeadline.getUTCFullYear()
      for (let calendarYear = year; calendarYear <= endYear; calendarYear += 1) {
        calendarYears.push(calendarYear)
        stageYears.add(calendarYear)
      }
    }
    return { project, allowedWorkdays, stageEnteredAt, calendarYears }
  })
  const years = [...stageYears]
  if (years.length) startIranianHolidayCalendarSync(years)
  const holidays = getCachedHolidayCalendar(years)
  const holidayCalendarStatus = getHolidayCalendarStatus(years)
  const stageFlow = stages.map((stage): DashboardStageFlowItem => {
    const items: DashboardStageProjectItem[] = candidates
      .filter(({ project }) => project.stageId === stage.id)
      .map(({ project, allowedWorkdays, stageEnteredAt, calendarYears }) => {
        if (allowedWorkdays === null) {
          return {
            id: project.id,
            projectNumber: project.projectNumber,
            projectName: project.projectName,
            ownerName: project.ownerName,
            stageEnteredAt,
            allowedWorkdays: null,
            deadlineDate: null,
            timingStatus: 'unconfigured'
          }
        }
        const deadlineDate = addWorkingDays(stageEnteredAt, allowedWorkdays, holidays)
        const hasCompleteCalendar = calendarYears.every(isHolidayCalendarYearComplete)
        const timingStatus = !hasCompleteCalendar
          ? 'calendar_pending'
          : deadlineDate < today
            ? 'overdue'
            : deadlineDate === today
              ? 'due_today'
              : 'on_track'
        return {
          id: project.id,
          projectNumber: project.projectNumber,
          projectName: project.projectName,
          ownerName: project.ownerName,
          stageEnteredAt,
          allowedWorkdays,
          deadlineDate: hasCompleteCalendar ? deadlineDate : null,
          timingStatus
        }
      })
    return {
      stageId: stage.id,
      stageName: stage.name,
      projectCount: items.length,
      dueTodayCount: items.filter((item) => item.timingStatus === 'due_today').length,
      overdueCount: items.filter((item) => item.timingStatus === 'overdue').length,
      projects: items
    }
  })
  return { stageFlow, holidayCalendarStatus }
}

/**
 * طبق فلسفه‌ی Dashboard در Blueprint (بخش ۱۵): هیچ عددی این‌جا ذخیره نمی‌شه، همه چیز
 * لحظه‌ای از روی پروژه‌ها و رویدادهای مالی محاسبه می‌شه. برای تعداد پروژه‌ی شخصی (نه
 * هزاران‌تا)، محاسبه‌ی حلقه‌ای روی همه‌ی پروژه‌ها کاملاً سریع و کافیه.
 */
export function getDashboardData(): DashboardData {
  const allProjects = listProjects()
  const statuses = listSettingsByCategory('status')
  const statusNameById = new Map(statuses.map((s) => [s.id, s.name]))
  const archivedStatus = statuses.find((s) => s.name === 'آرشیو')

  let totalContractAmount = 0
  let totalBalance = 0
  const needingAttention: ProjectAttentionItem[] = []
  const outstandingProjects: OutstandingProject[] = []

  for (const p of allProjects) {
    const summary = computeFinancialSummary(p.id)
    totalContractAmount += summary.contractAmount

    if (summary.balance > 0) {
      if (!p.receivableFollowUpPaused) {
        totalBalance += summary.balance
        outstandingProjects.push({
          projectId: p.id,
          projectNumber: p.projectNumber,
          projectName: p.projectName,
          ownerName: p.ownerName,
          referrerName: p.referrerName?.trim() || 'بدون ارجاع‌دهنده',
          balance: summary.balance,
          createdAt: p.createdAt
        })
        needingAttention.push({
          id: p.id,
          projectNumber: p.projectNumber,
          ownerName: p.ownerName,
          projectName: p.projectName,
          balance: summary.balance,
          createdAt: p.createdAt
        })
      }
    }
  }

  needingAttention.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const archivedProjects = archivedStatus
    ? allProjects.filter((p) => p.statusId === archivedStatus.id).length
    : 0

  const recentProjects: RecentProjectItem[] = [...allProjects]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      projectNumber: p.projectNumber,
      ownerName: p.ownerName,
      projectName: p.projectName,
      statusName: statusNameById.get(p.statusId) ?? null,
      createdAt: p.createdAt
    }))
  const activeProjectItems = [...allProjects]
    .filter((project) => !archivedStatus || project.statusId !== archivedStatus.id)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((project) => ({
      id: project.id,
      projectNumber: project.projectNumber,
      ownerName: project.ownerName,
      projectName: project.projectName,
      statusName: statusNameById.get(project.statusId) ?? null,
      createdAt: project.createdAt
    }))
  const paymentTotals = getPaymentTotalsSummary()
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const { stageFlow, holidayCalendarStatus } = buildStageFlow(allProjects, today)

  return {
    totalProjects: allProjects.length,
    activeProjects: allProjects.length - archivedProjects,
    archivedProjects,
    totalContractAmount,
    totalReceived: paymentTotals.totalReceived,
    totalRefunded: paymentTotals.totalRefunded,
    stamperFeesPaid: paymentTotals.stamperFeesPaid,
    netReceived: paymentTotals.netReceived,
    totalBalance,
    projectsWithBalanceCount: needingAttention.length,
    projectsNeedingAttention: needingAttention,
    outstandingByReferrer: groupOutstandingByReferrer(outstandingProjects),
    activeProjectItems,
    recentProjects,
    upcomingReminders: listUpcomingReminders(),
    stageFlow,
    holidayCalendarStatus
  }
}
