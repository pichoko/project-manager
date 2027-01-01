import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// اینجا توابعی که renderer (رابط کاربری) نیاز داره با دیتابیس یا فایل‌سیستم
// کار کنه، به‌صورت امن تعریف و expose می‌شن (هیچ‌وقت دسترسی مستقیم به Node/فایل‌سیستم
// به renderer داده نمی‌شه، فقط از همین مسیر کنترل‌شده).
const api = {
  getAccessPinStatus: () => ipcRenderer.invoke('auth:status'),
  verifyAccessPin: (pin: string) => ipcRenderer.invoke('auth:verify', pin),
  lockAccess: () => ipcRenderer.invoke('auth:lock'),
  onAccessLocked: (callback: (pinLength: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, pinLength: number): void => callback(pinLength)
    ipcRenderer.on('auth:locked', listener)
    return () => ipcRenderer.removeListener('auth:locked', listener)
  },
  setupAccessPin: (pin: string) => ipcRenderer.invoke('auth:setup', pin),
  changeAccessPin: (currentPin: string, newPin: string) =>
    ipcRenderer.invoke('auth:change', currentPin, newPin),
  removeAccessPin: (currentPin: string) => ipcRenderer.invoke('auth:remove', currentPin),
  dbPing: (): Promise<{ ok: boolean; projectCount: number; dbPath: string }> =>
    ipcRenderer.invoke('db:ping'),
  readApplicationLogs: () => ipcRenderer.invoke('logs:read'),
  writeClientErrorLog: (message: string) => ipcRenderer.invoke('logs:clientError', message),
  exportApplicationLogs: () => ipcRenderer.invoke('logs:export'),
  openApplicationLogs: () => ipcRenderer.invoke('logs:openFolder'),
  openDbFolder: (): Promise<void> => ipcRenderer.invoke('db:openFolder'),
  listProjects: () => ipcRenderer.invoke('projects:list'),
  getProject: (id: string) => ipcRenderer.invoke('projects:getById', id),
  createProject: (input: unknown) => ipcRenderer.invoke('projects:create', input),
  updateProject: (id: string, input: unknown) => ipcRenderer.invoke('projects:update', id, input),
  setProjectReceivableFollowUpPaused: (id: string, paused: boolean) =>
    ipcRenderer.invoke('projects:setReceivableFollowUpPaused', id, paused),
  listSettings: (category: string) => ipcRenderer.invoke('settings:listByCategory', category),
  listFinancialEvents: (projectId: string) =>
    ipcRenderer.invoke('financial:listByProject', projectId),
  getFinancialSummary: (projectId: string) => ipcRenderer.invoke('financial:summary', projectId),
  getPaymentsAnalytics: (annualRate?: number) => ipcRenderer.invoke('financial:paymentsAnalytics', annualRate),
  listPaymentEventsForReport: () => ipcRenderer.invoke('financial:paymentEventsReport'),
  getProjectFinancialReport: () => ipcRenderer.invoke('financial:projectReport'),
  createFinancialEvent: (input: unknown) => ipcRenderer.invoke('financial:create', input),
  calculateTariff: (input: unknown) => ipcRenderer.invoke('tariff:calculate', input),
  changeProjectStatusStage: (id: string, input: unknown) =>
    ipcRenderer.invoke('projects:changeStatusStage', id, input),
  updateQuotaDeduction: (id: string, input: unknown) =>
    ipcRenderer.invoke('projects:updateQuotaDeduction', id, input),
  getProjectStatusStageHistory: (id: string) =>
    ipcRenderer.invoke('projects:statusStageHistory', id),
  listProjectStageDurations: (id: string) =>
    ipcRenderer.invoke('projects:stageDurations', id),
  updateProjectStageDurations: (
    id: string,
    durations: Array<{ stageId: string; allowedWorkdays: number | null }>
  ) => ipcRenderer.invoke('projects:updateStageDurations', id, durations),
  updateProjectStatusStageHistoryDate: (projectId: string, eventId: string, eventDate: string) =>
    ipcRenderer.invoke('projects:updateStatusStageHistoryDate', projectId, eventId, eventDate),
  updateLatestProjectStatusStageHistoryDate: (projectId: string, eventDate: string) =>
    ipcRenderer.invoke('projects:updateLatestStatusStageHistoryDate', projectId, eventDate),
  createSetting: (category: string, name: string) =>
    ipcRenderer.invoke('settings:create', category, name),
  listTariffVersions: () => ipcRenderer.invoke('tariff:listVersions'),
  createTariffVersion: (input: unknown) => ipcRenderer.invoke('tariff:createVersion', input),
  listTariffRules: (tariffVersionId: string) =>
    ipcRenderer.invoke('tariff:listRules', tariffVersionId),
  createTariffRule: (input: unknown) => ipcRenderer.invoke('tariff:createRule', input),
  updateTariffRule: (id: string, input: unknown) =>
    ipcRenderer.invoke('tariff:updateRule', id, input),
  deleteTariffRule: (id: string) => ipcRenderer.invoke('tariff:deleteRule', id),
  listTimeline: (projectId: string) => ipcRenderer.invoke('timeline:listByProject', projectId),
  listProfessionalFees: (projectId: string) =>
    ipcRenderer.invoke('professionalFees:listByProject', projectId),
  createProfessionalFee: (input: unknown) => ipcRenderer.invoke('professionalFees:create', input),
  updateProfessionalFee: (
    id: string,
    projectId: string,
    personName: string,
    feeType: string,
    input: unknown
  ) => ipcRenderer.invoke('professionalFees:update', id, projectId, personName, feeType, input),
  deleteProfessionalFee: (id: string) => ipcRenderer.invoke('professionalFees:delete', id),
  getDashboardData: () => ipcRenderer.invoke('dashboard:getData'),
  getIranianHolidayCalendar: (years: number[]) =>
    ipcRenderer.invoke('calendar:getIranianHolidays', years),
  refreshIranianHolidayCalendar: (years: number[]) =>
    ipcRenderer.invoke('calendar:refreshIranianHolidays', years),
  onIranianHolidayCalendarUpdated: (callback: () => void) => {
    const listener = (): void => callback()
    ipcRenderer.on('calendar:holidaysUpdated', listener)
    return () => ipcRenderer.removeListener('calendar:holidaysUpdated', listener)
  },
  listOfficeExpenses: () => ipcRenderer.invoke('officeExpenses:list'),
  getOfficeExpensesSummary: () => ipcRenderer.invoke('officeExpenses:summary'),
  createOfficeExpense: (input: unknown) => ipcRenderer.invoke('officeExpenses:create', input),
  deleteOfficeExpense: (id: string) => ipcRenderer.invoke('officeExpenses:delete', id),
  listBackups: () => ipcRenderer.invoke('backup:list'),
  createManualBackup: () => ipcRenderer.invoke('backup:createManualInAppFolder'),
  exportBackupToFile: () => ipcRenderer.invoke('backup:exportToFile'),
  restoreFromFile: () => ipcRenderer.invoke('backup:restoreFromFile'),
  restoreFromAutoBackup: (fileName: string) =>
    ipcRenderer.invoke('backup:restoreFromAutoBackup', fileName),
  openBackupsFolder: () => ipcRenderer.invoke('backup:openFolder'),
  relaunchApp: () => ipcRenderer.invoke('backup:relaunchApp'),
  getAppVersion: () => ipcRenderer.invoke('system:getAppVersion'),
  checkForUpdate: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  cancelUpdateDownload: () => ipcRenderer.invoke('updater:cancelDownload'),
  installUpdateNow: () => ipcRenderer.invoke('updater:installNow'),
  onUpdateStatus: (callback: (status: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: unknown): void => callback(data)
    ipcRenderer.on('updater:status', listener)
    return () => ipcRenderer.removeListener('updater:status', listener)
  },
  deleteProject: (id: string) => ipcRenderer.invoke('projects:delete', id),
  restoreProject: (id: string) => ipcRenderer.invoke('projects:restore', id),
  listDeletedProjects: () => ipcRenderer.invoke('projects:listDeleted'),
  purgeArchivedProject: (id: string) => ipcRenderer.invoke('projects:purgeArchivedOne', id),
  purgeArchivedProjects: () => ipcRenderer.invoke('projects:purgeArchived'),
  searchProjects: (query: string) => ipcRenderer.invoke('projects:search', query),
  setActiveTariffVersion: (id: string) => ipcRenderer.invoke('tariff:setActiveVersion', id),
  getAutoLaunch: () => ipcRenderer.invoke('system:getAutoLaunch'),
  setAutoLaunch: (enabled: boolean) => ipcRenderer.invoke('system:setAutoLaunch', enabled),
  getCloseToTrayPreference: () => ipcRenderer.invoke('system:getCloseToTray'),
  setCloseToTrayPreference: (enabled: boolean) => ipcRenderer.invoke('system:setCloseToTray', enabled),
  pickFolder: () => ipcRenderer.invoke('system:pickFolder'),
  pickFile: () => ipcRenderer.invoke('system:pickFile'),
  openFolderPath: (folderPath: string) => ipcRenderer.invoke('system:openFolderPath', folderPath),
  readClipboardText: () => ipcRenderer.invoke('clipboard:readText'),
  writeClipboardText: (text: string) => ipcRenderer.invoke('clipboard:writeText', text),
  listInstallments: (projectId: string) => ipcRenderer.invoke('installments:list', projectId),
  createInstallment: (input: unknown) => ipcRenderer.invoke('installments:create', input),
  settleInstallment: (id: string, input: unknown) =>
    ipcRenderer.invoke('installments:settle', id, input),
  cancelInstallment: (id: string) => ipcRenderer.invoke('installments:cancel', id),
  listProjectTemplates: () => ipcRenderer.invoke('projectTemplates:list'),
  createProjectTemplate: (input: unknown) => ipcRenderer.invoke('projectTemplates:create', input),
  deleteProjectTemplate: (id: string) => ipcRenderer.invoke('projectTemplates:delete', id),
  listProjectAttachments: (projectId: string) => ipcRenderer.invoke('attachments:list', projectId),
  addProjectAttachment: (projectId: string) => ipcRenderer.invoke('attachments:add', projectId),
  openProjectAttachment: (id: string) => ipcRenderer.invoke('attachments:open', id),
  deleteProjectAttachment: (id: string) => ipcRenderer.invoke('attachments:delete', id),
  onAppNavigate: (callback: (path: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, path: string): void => callback(path)
    ipcRenderer.on('app:navigate', listener)
    return () => ipcRenderer.removeListener('app:navigate', listener)
  },
  resetAllData: (backupFirst: boolean) => ipcRenderer.invoke('backup:resetAllData', backupFirst),
  listNotes: (projectId: string) => ipcRenderer.invoke('notes:listByProject', projectId),
  createNote: (projectId: string, content: string) =>
    ipcRenderer.invoke('notes:create', projectId, content),
  updateNote: (id: string, content: string) => ipcRenderer.invoke('notes:update', id, content),
  deleteNote: (id: string) => ipcRenderer.invoke('notes:delete', id),
  listChecklist: (projectId: string) => ipcRenderer.invoke('checklist:listByProject', projectId),
  createChecklistItem: (projectId: string, title: string) =>
    ipcRenderer.invoke('checklist:create', projectId, title),
  toggleChecklistItem: (id: string, completed: boolean) =>
    ipcRenderer.invoke('checklist:toggle', id, completed),
  deleteChecklistItem: (id: string) => ipcRenderer.invoke('checklist:delete', id),
  listReminders: (projectId?: string) => ipcRenderer.invoke('reminders:list', projectId),
  createReminder: (input: unknown) => ipcRenderer.invoke('reminders:create', input),
  updateReminderStatus: (id: string, status: string) =>
    ipcRenderer.invoke('reminders:updateStatus', id, status)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
