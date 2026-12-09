/// <reference types="vite/client" />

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
  | { status: 'available'; version: string }
  | { status: 'not-available' }
  | { status: 'downloading'; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'error'; message: string }

export interface ProjectManagerApi {
  getAccessPinStatus: () => Promise<ApiResult<{ pinConfigured: boolean }>>
  verifyAccessPin: (pin: string) => Promise<ApiResult<null>>
  setupAccessPin: (pin: string) => Promise<ApiResult<null>>
  changeAccessPin: (currentPin: string, newPin: string) => Promise<ApiResult<null>>
  removeAccessPin: (currentPin: string) => Promise<ApiResult<null>>
  dbPing: () => Promise<{ ok: boolean; projectCount: number; dbPath: string }>
  readApplicationLogs: () => Promise<ApiResult<string>>
  writeClientErrorLog: (message: string) => Promise<ApiResult<null>>
  exportApplicationLogs: () => Promise<ApiResult<boolean>>
  openApplicationLogs: () => Promise<ApiResult<null>>
  openDbFolder: () => Promise<void>
  listProjects: () => Promise<ApiResult<ProjectRecord[]>>
  getProject: (id: string) => Promise<ApiResult<ProjectRecord>>
  createProject: (input: Record<string, unknown>) => Promise<ApiResult<{ id: string }>>
  updateProject: (id: string, input: Record<string, unknown>) => Promise<ApiResult<null>>
  changeProjectStatusStage: (
    id: string,
    input: { statusId?: string; stageId?: string; reason?: string; eventDate?: string }
  ) => Promise<ApiResult<null>>
  updateQuotaDeduction: (
    id: string,
    input: { quotaDeductorName?: string; quotaDeductionDate?: string }
  ) => Promise<ApiResult<null>>
  getProjectStatusStageHistory: (id: string) => Promise<ApiResult<ProjectEventRecord[]>>
  updateProjectStatusStageHistoryDate: (
    projectId: string,
    eventId: string,
    eventDate: string
  ) => Promise<ApiResult<null>>
  updateLatestProjectStatusStageHistoryDate: (
    projectId: string,
    eventDate: string
  ) => Promise<ApiResult<null>>
  listSettings: (category: string) => Promise<ApiResult<SettingItem[]>>
  createSetting: (category: string, name: string) => Promise<ApiResult<{ id: string }>>
  listFinancialEvents: (projectId: string) => Promise<ApiResult<FinancialEventRecord[]>>
  getFinancialSummary: (projectId: string) => Promise<ApiResult<FinancialSummary>>
  getPaymentsAnalytics: (annualRate?: number) => Promise<ApiResult<PaymentsAnalytics>>
  listPaymentEventsForReport: () => Promise<ApiResult<PaymentReportRecord[]>>
  getProjectFinancialReport: () => Promise<ApiResult<ProjectFinancialReportRecord[]>>
  createFinancialEvent: (input: Record<string, unknown>) => Promise<ApiResult<{ id: string }>>
  calculateTariff: (input: {
    discipline: string
    floorCount?: number
    area: number
    tariffVersionId?: string
    basis?: TariffCalculationBasis
  }) => Promise<ApiResult<TariffCalculationData>>
  listTariffVersions: () => Promise<ApiResult<TariffVersionRecord[]>>
  createTariffVersion: (input: {
    year: number
    title: string
    copyFromVersionId?: string
  }) => Promise<ApiResult<{ id: string }>>
  listTariffRules: (tariffVersionId: string) => Promise<ApiResult<TariffRuleRecord[]>>
  createTariffRule: (input: Record<string, unknown>) => Promise<ApiResult<{ id: string }>>
  updateTariffRule: (id: string, input: Record<string, unknown>) => Promise<ApiResult<null>>
  deleteTariffRule: (id: string) => Promise<ApiResult<null>>
  listTimeline: (projectId: string) => Promise<ApiResult<TimelineRecord[]>>
  listProfessionalFees: (projectId: string) => Promise<ApiResult<ProfessionalFeeRecord[]>>
  createProfessionalFee: (input: Record<string, unknown>) => Promise<ApiResult<{ id: string }>>
  updateProfessionalFee: (
    id: string,
    projectId: string,
    personName: string,
    feeType: string,
    input: Record<string, unknown>
  ) => Promise<ApiResult<null>>
  deleteProfessionalFee: (id: string) => Promise<ApiResult<null>>
  getDashboardData: () => Promise<ApiResult<DashboardData>>
  listOfficeExpenses: () => Promise<ApiResult<OfficeExpenseRecord[]>>
  getOfficeExpensesSummary: () => Promise<ApiResult<OfficeExpensesSummary>>
  createOfficeExpense: (input: Record<string, unknown>) => Promise<ApiResult<{ id: string }>>
  deleteOfficeExpense: (id: string) => Promise<ApiResult<null>>
  listBackups: () => Promise<ApiResult<BackupFileInfo[]>>
  createManualBackup: () => Promise<ApiResult<{ path: string }>>
  exportBackupToFile: () => Promise<ApiResult<{ path: string }>>
  restoreFromFile: () => Promise<ApiResult<null>>
  restoreFromAutoBackup: (fileName: string) => Promise<ApiResult<null>>
  openBackupsFolder: () => Promise<void>
  relaunchApp: () => Promise<void>
  getAppVersion: () => Promise<string>
  checkForUpdate: () => Promise<ApiResult<null>>
  installUpdateNow: () => Promise<void>
  onUpdateStatus: (callback: (status: UpdaterStatus) => void) => () => void
  deleteProject: (id: string) => Promise<ApiResult<null>>
  restoreProject: (id: string) => Promise<ApiResult<null>>
  listDeletedProjects: () => Promise<ApiResult<ProjectRecord[]>>
  purgeArchivedProject: (id: string) => Promise<ApiResult<null>>
  purgeArchivedProjects: () => Promise<ApiResult<{ deletedCount: number }>>
  searchProjects: (query: string) => Promise<ApiResult<ProjectRecord[]>>
  setActiveTariffVersion: (id: string) => Promise<ApiResult<null>>
  getAutoLaunch: () => Promise<boolean>
  setAutoLaunch: (enabled: boolean) => Promise<void>
  pickFolder: () => Promise<string | null>
  pickFile: () => Promise<string | null>
  openFolderPath: (folderPath: string) => Promise<void>
  readClipboardText: () => Promise<ApiResult<string>>
  writeClipboardText: (text: string) => Promise<ApiResult<null>>
  listInstallments: (projectId: string) => Promise<ApiResult<PaymentInstallmentRecord[]>>
  createInstallment: (input: {
    projectId: string
    title: string
    amount: number
    dueDate: string
  }) => Promise<ApiResult<{ id: string }>>
  settleInstallment: (
    id: string,
    input: { eventDate: string; paymentMethodId?: string }
  ) => Promise<ApiResult<null>>
  cancelInstallment: (id: string) => Promise<ApiResult<null>>
  listProjectTemplates: () => Promise<ApiResult<ProjectTemplateRecord[]>>
  createProjectTemplate: (input: {
    name: string
    city?: string
    frameTypeId?: string
    initialArea?: number
    floorCount?: number
  }) => Promise<ApiResult<{ id: string }>>
  deleteProjectTemplate: (id: string) => Promise<ApiResult<null>>
  listProjectAttachments: (projectId: string) => Promise<ApiResult<ProjectAttachmentRecord[]>>
  addProjectAttachment: (projectId: string) => Promise<ApiResult<string[]>>
  openProjectAttachment: (id: string) => Promise<ApiResult<null>>
  deleteProjectAttachment: (id: string) => Promise<ApiResult<null>>
  onAppNavigate: (callback: (path: string) => void) => () => void
  resetAllData: (backupFirst: boolean) => Promise<ApiResult<null>>
  listNotes: (projectId: string) => Promise<ApiResult<NoteRecord[]>>
  createNote: (projectId: string, content: string) => Promise<ApiResult<{ id: string }>>
  updateNote: (id: string, content: string) => Promise<ApiResult<null>>
  deleteNote: (id: string) => Promise<ApiResult<null>>
  listChecklist: (projectId: string) => Promise<ApiResult<ChecklistItemRecord[]>>
  createChecklistItem: (projectId: string, title: string) => Promise<ApiResult<{ id: string }>>
  toggleChecklistItem: (id: string, completed: boolean) => Promise<ApiResult<null>>
  deleteChecklistItem: (id: string) => Promise<ApiResult<null>>
  listReminders: (projectId?: string) => Promise<ApiResult<ReminderRecord[]>>
  createReminder: (input: {
    projectId?: string
    title: string
    description?: string
    dueDate: string
    dueTime?: string
    priority: ReminderPriority
  }) => Promise<ApiResult<{ id: string }>>
  updateReminderStatus: (id: string, status: ReminderStatus) => Promise<ApiResult<null>>
}

declare global {
  interface Window {
    api: ProjectManagerApi
  }
}
