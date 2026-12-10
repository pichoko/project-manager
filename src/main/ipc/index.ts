import { registerSystemIpc } from './system'
import { registerProjectsIpc } from './projects'
import { registerSettingsIpc } from './settings'
import { registerFinancialIpc } from './financial'
import { registerTariffIpc } from './tariff'
import { registerTimelineIpc } from './timeline'
import { registerProfessionalFeesIpc } from './professionalFees'
import { registerDashboardIpc } from './dashboard'
import { registerOfficeExpensesIpc } from './officeExpenses'
import { registerBackupIpc } from './backup'
import { registerNotesIpc } from './notes'
import { registerChecklistIpc } from './checklist'
import { registerRemindersIpc } from './reminders'
import { registerInstallmentsIpc } from './installments'
import { registerProjectTemplatesIpc } from './projectTemplates'
import { registerAttachmentsIpc } from './attachments'
import { registerLogsIpc } from './logs'
import { registerAuthIpc } from './auth'
import { registerCalendarIpc } from './calendar'

export function registerAllIpcHandlers(): void {
  registerSystemIpc()
  registerProjectsIpc()
  registerSettingsIpc()
  registerFinancialIpc()
  registerTariffIpc()
  registerTimelineIpc()
  registerProfessionalFeesIpc()
  registerDashboardIpc()
  registerOfficeExpensesIpc()
  registerBackupIpc()
  registerNotesIpc()
  registerChecklistIpc()
  registerRemindersIpc()
  registerInstallmentsIpc()
  registerProjectTemplatesIpc()
  registerAttachmentsIpc()
  registerLogsIpc()
  registerAuthIpc()
  registerCalendarIpc()

  // فیچرهای بعدی فقط یک خط این‌جا اضافه می‌کنن بدون این‌که به بقیه‌ی فایل‌ها دست بزنن.
}
