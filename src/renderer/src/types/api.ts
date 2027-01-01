// Typed contract exposed by the preload bridge; keep this aligned with src/preload/index.ts.
import type {
  ApiResult,
  SettingItem,
  ProjectRecord,
  ProjectEventRecord,
  ProjectStageDurationRecord,
  FinancialEventRecord,
  PaymentReportRecord,
  ProjectFinancialReportRecord,
  PaymentInstallmentRecord,
  ProjectTemplateRecord,
  ProjectAttachmentRecord,
  FinancialSummary,
  TariffCalculationData,
  TariffCalculationBasis,
  TariffVersionRecord,
  TariffRuleRecord,
  TimelineRecord,
  ProfessionalFeeRecord,
  DashboardData,
  IranianHolidayCalendarData,
  ReminderPriority,
  ReminderStatus,
  ReminderRecord,
  PaymentsAnalytics,
  OfficeExpenseRecord,
  OfficeExpensesSummary,
  BackupFileInfo,
  NoteRecord,
  ChecklistItemRecord,
  UpdaterStatus
} from './domain'

export interface ProjectManagerApi {
  getAccessPinStatus: () => Promise<ApiResult<{ pinConfigured: boolean; pinLength: number | null }>>
  verifyAccessPin: (pin: string) => Promise<ApiResult<null>>
  lockAccess: () => Promise<ApiResult<{ pinLength: number }>>
  onAccessLocked: (callback: (pinLength: number) => void) => () => void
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
  setProjectReceivableFollowUpPaused: (id: string, paused: boolean) => Promise<ApiResult<null>>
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
  listProjectStageDurations: (id: string) => Promise<ApiResult<ProjectStageDurationRecord[]>>
  updateProjectStageDurations: (
    id: string,
    durations: Array<{ stageId: string; allowedWorkdays: number | null }>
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
  onIranianHolidayCalendarUpdated: (callback: () => void) => () => void
  getIranianHolidayCalendar: (years: number[]) =>
    Promise<ApiResult<IranianHolidayCalendarData>>
  refreshIranianHolidayCalendar: (years: number[]) =>
    Promise<ApiResult<IranianHolidayCalendarData>>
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
  downloadUpdate: () => Promise<ApiResult<null>>
  cancelUpdateDownload: () => Promise<ApiResult<null>>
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
  getCloseToTrayPreference: () => Promise<ApiResult<boolean>>
  setCloseToTrayPreference: (enabled: boolean) => Promise<ApiResult<boolean>>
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
