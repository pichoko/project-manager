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
    totalBalance += summary.balance

    if (summary.balance > 0) {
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
    upcomingReminders: listUpcomingReminders()
  }
}
