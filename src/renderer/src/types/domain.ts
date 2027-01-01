// Data contracts shared by renderer features and IPC API types.

export interface ApiError {
  code: string
  message: string
}

export interface ApiResult<T> {
  ok: boolean
  data?: T
  error?: ApiError
}

export interface SettingItem {
  id: string
  category: string
  name: string
  color: string | null
  icon: string | null
  displayOrder: number
  active: boolean
  createdAt: string
}

export interface ProjectRecord {
  id: string
  projectNumber: string
  projectName: string | null
  ownerName: string
  phoneNumber: string | null
  city: string | null
  address: string | null
  renovationCode: string | null
  projectCode: string | null
  registrationPlate: string | null
  referrerName: string | null
  engineerId: string | null
  checkerId: string | null
  statusId: string
  stageId: string
  receivableFollowUpPaused: boolean
  structureTypeId: string | null
  frameTypeId: string | null
  initialArea: number | null
  floorCount: number | null
  tariffCalculationBasis?: 'both' | 'floors' | 'area'
  statusDate?: string | null
  quotaDeductorName: string | null
  quotaDeductionDate: string | null
  checkerName: string | null
  folderPath: string | null
  description: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export interface ProjectEventRecord {
  id: string
  projectId: string
  eventType: string
  oldValue: string | null
  newValue: string | null
  reason: string | null
  eventDate: string
  createdAt: string
}

export type FinancialEventType = 'estimate' | 'discount' | 'payment' | 'refund'

export interface FinancialEventRecord {
  id: string
  projectId: string
  eventType: FinancialEventType
  amount: number
  discountPercent: number | null
  baseAmount: number | null
  eventDate: string
  paymentMethodId: string | null
  referenceNumber: string | null
  description: string | null
  createdAt: string
}

export interface PaymentReportRecord {
  projectId: string
  projectNumber: string
  projectName: string | null
  ownerName: string
  eventType: 'payment' | 'refund'
  amount: number
  eventDate: string
  paymentMethodId: string | null
  paymentMethodName: string | null
}

export interface ProjectFinancialReportRecord {
  projectId: string
  contractAmount: number
  totalReceived: number
  balance: number
}

export interface PaymentInstallmentRecord {
  id: string
  projectId: string
  title: string
  amount: number
  dueDate: string
  status: 'planned' | 'paid' | 'cancelled'
  financialEventId: string | null
  paidAt: string | null
  createdAt: string
}

export interface ProjectTemplateRecord {
  id: string
  name: string
  city: string | null
  frameTypeId: string | null
  initialArea: number | null
  floorCount: number | null
  createdAt: string
}

export interface ProjectAttachmentRecord {
  id: string
  projectId: string
  fileName: string
  fileType: string | null
  fileSize: number | null
  createdAt: string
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

export interface TariffCalculationData {
  unitRate: number
  amount: number
  ruleDescription: string
  tariffYear: number
  tariffVersionId: string
}

export type TariffCalculationBasis = 'both' | 'floors' | 'area'

export interface TariffVersionRecord {
  id: string
  year: number
  title: string
  isActive: boolean
  createdAt: string
}

export interface TariffRuleRecord {
  id: string
  tariffVersionId: string
  discipline: string
  minFloors: number
  maxFloors: number | null
  minArea: number
  maxArea: number | null
  unitRate: number
  displayOrder: number
  createdAt: string
}

export interface TimelineRecord {
  id: string
  projectId: string
  eventType: string
  title: string
  description: string | null
  eventDate: string
  metadata: string | null
  createdAt: string
}

export type ProfessionalFeeType = 'checker' | 'stamper'

export interface ProfessionalFeeRecord {
  id: string
  projectId: string
  feeType: ProfessionalFeeType
  personName: string
  amountDue: number
  amountPaid: number
  settled: boolean
  settledAt: string | null
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface ProjectAttentionItem {
  id: string
  projectNumber: string
  ownerName: string
  projectName: string | null
  balance: number
  createdAt: string
}

export interface OutstandingByReferrer {
  referrerName: string
  balance: number
  projectCount: number
  projects: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    balance: number
    createdAt?: string
  }>
}

export interface RecentProjectItem {
  id: string
  projectNumber: string
  ownerName: string
  projectName: string | null
  statusName: string | null
  createdAt: string
}

export interface ProjectStageDurationRecord {
  stageId: string
  allowedWorkdays: number
}

export type ProjectStageTimingStatus =
  | 'unconfigured'
  | 'calendar_pending'
  | 'on_track'
  | 'due_today'
  | 'overdue'

export interface DashboardStageProjectItem {
  id: string
  projectNumber: string
  projectName: string | null
  ownerName: string
  stageEnteredAt: string
  allowedWorkdays: number | null
  deadlineDate: string | null
  timingStatus: ProjectStageTimingStatus
}

export interface DashboardStageFlowItem {
  stageId: string
  stageName: string
  projectCount: number
  dueTodayCount: number
  overdueCount: number
  projects: DashboardStageProjectItem[]
}

export type HolidayCalendarStatus = 'ready' | 'loading' | 'error'

export interface IranianHolidayCalendarData {
  dates: string[]
  status: HolidayCalendarStatus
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
  upcomingReminders: ReminderRecord[]
  stageFlow: DashboardStageFlowItem[]
  holidayCalendarStatus: HolidayCalendarStatus
}

export type ReminderPriority = 'low' | 'medium' | 'high'
export type ReminderStatus = 'pending' | 'done' | 'cancelled'

export interface ReminderRecord {
  id: string
  projectId: string | null
  title: string
  description: string | null
  dueDate: string
  dueTime: string | null
  priority: ReminderPriority
  status: ReminderStatus
  createdAt: string
  updatedAt: string
  projectNumber: string | null
  projectName: string | null
  ownerName: string | null
  projectCreatedAt?: string | null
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

export interface OfficeExpenseRecord {
  id: string
  category: string
  amount: number
  expenseDate: string
  description: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export interface OfficeExpensesSummary {
  total: number
  thisMonthTotal: number
}

export interface BackupFileInfo {
  fileName: string
  sizeBytes: number
  createdAt: string
}

export interface NoteRecord {
  id: string
  projectId: string
  content: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export interface ChecklistItemRecord {
  id: string
  projectId: string
  title: string
  completed: boolean
  completedAt: string | null
  displayOrder: number
  createdAt: string
}

export type UpdaterStatus =
  | { status: 'checking' }
  | { status: 'available'; version: string; releaseNotes?: string }
  | { status: 'not-available' }
  | { status: 'downloading'; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string }
