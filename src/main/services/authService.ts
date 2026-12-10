import { app, safeStorage } from 'electron'
import { timingSafeEqual } from 'crypto'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'

const pinFile = (): string => join(app.getPath('userData'), 'access-pin.bin')
const maxAttempts = 5
const lockoutDurationMs = 30_000
let failedAttempts = 0
let lockedUntil = 0
let accessGranted = false

function ensureEncryptionAvailable(): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('ذخیره‌سازی امن رمز در ویندوز در دسترس نیست.')
  }
}

function readPin(): string | null {
  ensureEncryptionAvailable()
  const path = pinFile()
  if (!existsSync(path)) return null
  return safeStorage.decryptString(readFileSync(path))
}

function pinsMatch(providedPin: string, savedPin: string): boolean {
  const provided = Buffer.from(providedPin, 'utf8')
  const saved = Buffer.from(savedPin, 'utf8')
  return provided.length === saved.length && timingSafeEqual(provided, saved)
}

function validatePin(pin: string): string | null {
  if (!/^\d{6,12}$/.test(pin)) return 'رمز باید بین ۶ تا ۱۲ رقم باشد.'
  return null
}

export function hasAccessPin(): boolean {
  return readPin() !== null
}

export function getAccessPinStatus(): { pinConfigured: boolean; pinLength: number | null } {
  const pin = readPin()
  return { pinConfigured: pin !== null, pinLength: pin?.length ?? null }
}

export function lockAccess(): number {
  const pin = readPin()
  if (!pin) throw new Error('برای قفل‌کردن برنامه، ابتدا رمز ورود را در تنظیمات فعال کنید.')
  accessGranted = false
  return pin.length
}

export function isAccessAuthenticated(): boolean {
  return !hasAccessPin() || accessGranted
}

function verifyPinCredentials(pin: string): { ok: boolean; message?: string } {
  if (Date.now() < lockedUntil) {
    const remainingSeconds = Math.ceil((lockedUntil - Date.now()) / 1000)
    return { ok: false, message: `به‌دلیل تلاش‌های ناموفق، ${remainingSeconds} ثانیه صبر کنید.` }
  }
  const savedPin = readPin()
  if (!savedPin) return { ok: false, message: 'برای برنامه رمز ورود تنظیم نشده است.' }
  if (!pinsMatch(pin, savedPin)) {
    failedAttempts += 1
    if (failedAttempts >= maxAttempts) {
      failedAttempts = 0
      lockedUntil = Date.now() + lockoutDurationMs
      return { ok: false, message: 'تلاش‌های ناموفق بیش از حد بود؛ ۳۰ ثانیه دیگر دوباره تلاش کنید.' }
    }
    return { ok: false, message: 'رمز ورود درست نیست.' }
  }
  failedAttempts = 0
  lockedUntil = 0
  return { ok: true }
}

export function verifyAccessPin(pin: string): { ok: boolean; message?: string } {
  const result = verifyPinCredentials(pin)
  if (!result.ok) return result
  accessGranted = true
  return { ok: true }
}

export function verifyMobileAccessPin(pin: string): { ok: boolean; message?: string } {
  if (!hasAccessPin()) return { ok: false, message: 'برای دسترسی موبایل، ابتدا در برنامه رمز ورود تنظیم کنید.' }
  return verifyPinCredentials(pin)
}

export function setAccessPin(pin: string): void {
  const validationMessage = validatePin(pin)
  if (validationMessage) throw new Error(validationMessage)
  if (readPin() !== null) throw new Error('برای تغییر رمز، ابتدا رمز فعلی را تأیید کنید.')
  writeFileSync(pinFile(), safeStorage.encryptString(pin), { mode: 0o600 })
  accessGranted = true
}

export function changeAccessPin(currentPin: string, newPin: string): void {
  const validationMessage = validatePin(newPin)
  if (validationMessage) throw new Error(validationMessage)
  const result = verifyAccessPin(currentPin)
  if (!result.ok) throw new Error(result.message)
  writeFileSync(pinFile(), safeStorage.encryptString(newPin), { mode: 0o600 })
  accessGranted = true
}

export function removeAccessPin(currentPin: string): void {
  const result = verifyAccessPin(currentPin)
  if (!result.ok) throw new Error(result.message)
  const path = pinFile()
  if (existsSync(path)) unlinkSync(path)
  failedAttempts = 0
  lockedUntil = 0
  accessGranted = true
}
