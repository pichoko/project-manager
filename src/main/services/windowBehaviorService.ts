import { app, BrowserWindow, dialog, Menu, nativeImage, Tray } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { getAccessPinStatus, lockAccess } from './authService'

const preferenceFile = (): string => join(app.getPath('userData'), 'window-preferences.json')
const trayIconFile = (): string =>
  is.dev ? join(__dirname, '../../build/icon.png') : join(process.resourcesPath, 'tray-icon.png')

let closeToTrayEnabled = false
let preferenceLoadError: Error | null = null
let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let initialized = false
let appQuitting = false

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readCloseToTrayPreference(): boolean {
  const path = preferenceFile()
  if (!existsSync(path)) return false
  const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (!isRecord(value) || typeof value.closeToTray !== 'boolean') {
    throw new Error('تنظیم رفتار بستن پنجره معتبر نیست.')
  }
  return value.closeToTray
}

function requireAccessPin(): void {
  if (!getAccessPinStatus().pinConfigured) {
    throw new Error('برای قفل خودکار هنگام رفتن به سینی، ابتدا رمز ورود را در تنظیمات امنیت فعال کنید.')
  }
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function destroyTray(): void {
  tray?.destroy()
  tray = null
}

function createTray(): void {
  if (tray) return
  const icon = nativeImage.createFromPath(trayIconFile())
  if (icon.isEmpty()) throw new Error('آیکون سینی سیستم پیدا نشد.')

  tray = new Tray(icon.resize({ width: 16, height: 16 }))
  tray.setToolTip('مدیریت پروژه')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'نمایش برنامه', click: showMainWindow },
    { type: 'separator' },
    { label: 'خروج کامل از برنامه', click: () => app.quit() }
  ]))
  tray.on('click', showMainWindow)
  tray.on('double-click', showMainWindow)
}

export function initializeWindowBehavior(window: BrowserWindow): void {
  mainWindow = window
  if (!initialized) {
    initialized = true
    app.on('before-quit', () => {
      appQuitting = true
    })
    try {
      closeToTrayEnabled = readCloseToTrayPreference()
      if (closeToTrayEnabled) {
        requireAccessPin()
        if (process.platform === 'win32') createTray()
      }
    } catch (cause) {
      preferenceLoadError = cause instanceof Error ? cause : new Error(String(cause))
      closeToTrayEnabled = false
      destroyTray()
      console.error('Unable to initialize window behavior:', preferenceLoadError)
    }
  }

  window.on('close', (event) => {
    if (process.platform !== 'win32' || !closeToTrayEnabled || appQuitting) return
    event.preventDefault()
    try {
      const pinLength = lockAccess()
      window.webContents.send('auth:locked', pinLength)
      window.hide()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'قفل خودکار برنامه ناموفق بود.'
      console.error('Unable to lock app before hiding it to the tray:', error)
      void dialog.showMessageBox(window, {
        type: 'warning',
        title: 'قفل خودکار ممکن نیست',
        message,
        buttons: ['باشه']
      }).catch((dialogError: unknown) => {
        console.error('Unable to display tray lock error:', dialogError)
      })
    }
  })
}

export function getCloseToTrayPreference(): boolean {
  if (preferenceLoadError) throw preferenceLoadError
  return closeToTrayEnabled
}

export function setCloseToTrayPreference(enabled: boolean): void {
  if (typeof enabled !== 'boolean') throw new Error('مقدار تنظیم بستن به سینی معتبر نیست.')
  if (enabled && process.platform !== 'win32') {
    throw new Error('رفتن به سینی سیستم فقط در ویندوز پشتیبانی می‌شود.')
  }
  if (enabled) requireAccessPin()

  if (enabled) createTray()
  try {
    writeFileSync(preferenceFile(), JSON.stringify({ closeToTray: enabled }), { encoding: 'utf8', mode: 0o600 })
  } catch (error) {
    if (enabled && !closeToTrayEnabled) destroyTray()
    throw error
  }

  preferenceLoadError = null
  closeToTrayEnabled = enabled
  if (!enabled) destroyTray()
}

export { showMainWindow }
