import { ipcMain } from 'electron'
import {
  cancelInstallment,
  createInstallment,
  listInstallments,
  type CreateInstallmentInput
} from '../services/installmentService'
import { settleInstallment } from '../services/installmentService'

export function registerInstallmentsIpc(): void {
  ipcMain.handle('installments:list', (_event, projectId: string) => {
    try {
      return { ok: true, data: listInstallments(projectId) }
    } catch (error) {
      console.error(error)
      return { ok: false, error: { code: 'DB_ERROR', message: 'خطا در دریافت اقساط پروژه' } }
    }
  })

  ipcMain.handle('installments:create', (_event, input: CreateInstallmentInput) => {
    try {
      return { ok: true, data: { id: createInstallment(input) } }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: { code: 'INVALID_INSTALLMENT', message: error instanceof Error ? error.message : 'خطا در ثبت قسط' }
      }
    }
  })

  ipcMain.handle(
    'installments:settle',
    (_event, id: string, input: { eventDate: string; paymentMethodId?: string }) => {
      try {
        settleInstallment(id, input)
        return { ok: true }
      } catch (error) {
        console.error(error)
        return {
          ok: false,
          error: { code: 'INSTALLMENT_SETTLEMENT_FAILED', message: error instanceof Error ? error.message : 'خطا در تسویه قسط' }
        }
      }
    }
  )

  ipcMain.handle('installments:cancel', (_event, id: string) => {
    try {
      cancelInstallment(id)
      return { ok: true }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: { code: 'INSTALLMENT_CANCEL_FAILED', message: error instanceof Error ? error.message : 'خطا در لغو قسط' }
      }
    }
  })
}
