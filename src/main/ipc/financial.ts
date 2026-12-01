import { ipcMain } from 'electron'
import {
  computeFinancialSummary,
  createFinancialEvent,
  getPaymentsAnalytics,
  getProjectFinancialReport,
  listFinancialEvents,
  listPaymentEventsForReport,
  type CreateFinancialEventRequest
} from '../services/financialService'

export function registerFinancialIpc(): void {
  ipcMain.handle('financial:paymentsAnalytics', (_event, annualRate?: number) => {
    try {
      return { ok: true, data: getPaymentsAnalytics(annualRate ?? 30) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در تهیه‌ی گزارش پرداخت‌ها' } }
    }
  })

  ipcMain.handle('financial:paymentEventsReport', () => {
    try {
      return { ok: true, data: listPaymentEventsForReport() }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در تهیه‌ی ریزگزارش پرداخت‌ها' } }
    }
  })

  ipcMain.handle('financial:projectReport', () => {
    try {
      return { ok: true, data: getProjectFinancialReport() }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در تهیه‌ی خلاصه‌ی مالی پروژه‌ها' } }
    }
  })

  ipcMain.handle('financial:listByProject', (_event, projectId: string) => {
    try {
      return { ok: true, data: listFinancialEvents(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت اطلاعات مالی' } }
    }
  })

  ipcMain.handle('financial:summary', (_event, projectId: string) => {
    try {
      return { ok: true, data: computeFinancialSummary(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در محاسبه‌ی خلاصه‌ی مالی' } }
    }
  })

  ipcMain.handle('financial:create', (_event, input: CreateFinancialEventRequest) => {
    try {
      const id = createFinancialEvent(input)
      return { ok: true, data: { id } }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در ثبت رویداد مالی' } }
    }
  })
}
