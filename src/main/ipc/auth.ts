import { ipcMain } from 'electron'
import {
  changeAccessPin,
  getAccessPinStatus,
  lockAccess,
  removeAccessPin,
  setAccessPin,
  verifyAccessPin
} from '../services/authService'
import { revokeMobileSessions } from '../services/mobileAccessService'

function validPinInput(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{1,12}$/.test(pin)
}

export function registerAuthIpc(): void {
  ipcMain.handle('auth:status', () => {
    try {
      return { ok: true, data: getAccessPinStatus() }
    } catch (error) {
      console.error('Unable to read access PIN status:', error)
      return { ok: false, error: { code: 'AUTH_STORAGE_ERROR', message: error instanceof Error ? error.message : 'بررسی وضعیت رمز ناموفق بود.' } }
    }
  })

  ipcMain.handle('auth:lock', () => {
    try {
      return { ok: true, data: { pinLength: lockAccess() } }
    } catch (error) {
      return {
        ok: false,
        error: {
          code: 'AUTH_LOCK_ERROR',
          message: error instanceof Error ? error.message : 'قفل‌کردن برنامه ناموفق بود.'
        }
      }
    }
  })

  ipcMain.handle('auth:verify', (_event, pin: unknown) => {
    if (!validPinInput(pin)) {
      return { ok: false, error: { code: 'VALIDATION', message: 'رمز را فقط با رقم وارد کنید.' } }
    }
    try {
      const result = verifyAccessPin(pin)
      if (!result.ok) return { ok: false, error: { code: 'AUTH_FAILED', message: result.message ?? 'رمز ورود درست نیست.' } }
      return { ok: true }
    } catch (error) {
      console.error('Unable to verify access PIN:', error)
      return { ok: false, error: { code: 'AUTH_STORAGE_ERROR', message: error instanceof Error ? error.message : 'تأیید رمز ناموفق بود.' } }
    }
  })

  ipcMain.handle('auth:setup', (_event, pin: unknown) => {
    if (!validPinInput(pin)) {
      return { ok: false, error: { code: 'VALIDATION', message: 'رمز را فقط با رقم وارد کنید.' } }
    }
    try {
      setAccessPin(pin)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: { code: 'AUTH_SETUP_ERROR', message: error instanceof Error ? error.message : 'تنظیم رمز ناموفق بود.' } }
    }
  })

  ipcMain.handle('auth:change', (_event, currentPin: unknown, newPin: unknown) => {
    if (!validPinInput(currentPin) || !validPinInput(newPin)) {
      return { ok: false, error: { code: 'VALIDATION', message: 'رمز را فقط با رقم وارد کنید.' } }
    }
    try {
      changeAccessPin(currentPin, newPin)
      revokeMobileSessions()
      return { ok: true }
    } catch (error) {
      return { ok: false, error: { code: 'AUTH_CHANGE_ERROR', message: error instanceof Error ? error.message : 'تغییر رمز ناموفق بود.' } }
    }
  })

  ipcMain.handle('auth:remove', (_event, currentPin: unknown) => {
    if (!validPinInput(currentPin)) {
      return { ok: false, error: { code: 'VALIDATION', message: 'رمز را فقط با رقم وارد کنید.' } }
    }
    try {
      removeAccessPin(currentPin)
      revokeMobileSessions()
      return { ok: true }
    } catch (error) {
      return { ok: false, error: { code: 'AUTH_REMOVE_ERROR', message: error instanceof Error ? error.message : 'غیرفعال‌کردن رمز ناموفق بود.' } }
    }
  })
}
