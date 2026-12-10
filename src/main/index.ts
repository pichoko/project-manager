import { app, shell, BrowserWindow, Notification } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { getDatabase } from './database/client'
import { registerAllIpcHandlers } from './ipc'
import { registerUpdaterIpc, checkForUpdatesInBackground } from './ipc/updater'
import { runAutoBackupIfNeeded } from './services/backupService'
import { listUpcomingInstallments } from './services/installmentService'
import { initializeAppLogger } from './services/appLogger'
import { isAccessAuthenticated } from './services/authService'
import { startMobileAccessServer, stopMobileAccessServer } from './services/mobileAccessService'
import { initializeWindowBehavior, showMainWindow } from './services/windowBehaviorService'
import {
  setHolidayCalendarUpdateNotifier,
  startIranianHolidayCalendarSync
} from './services/iranianHolidayCalendarService'

let notifiedDayKey = ''
const notifiedInstallments = new Set<string>()
const UPDATE_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000

app.commandLine.appendSwitch('force_high_performance_gpu')
const hasSingleInstanceLock = app.requestSingleInstanceLock()

function notifyDueInstallments(window: BrowserWindow): void {
  try {
    if (!isAccessAuthenticated() || !Notification.isSupported()) return
    const today = new Date()
    const dayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    if (notifiedDayKey !== dayKey) {
      notifiedDayKey = dayKey
      notifiedInstallments.clear()
    }
    const due = listUpcomingInstallments(1).filter((installment) => !notifiedInstallments.has(installment.id))
    if (due.length === 0) return

    const visible = due.slice(0, 3)
    const hasOverdue = due.some((installment) => installment.dueDate < dayKey)
    const details = visible
      .map((installment) => `${installment.projectNumber} · ${installment.title} · ${installment.amount.toLocaleString('fa-IR')} تومان`)
      .join('\n')
    const extraCount = due.length - visible.length
    const notification = new Notification({
      title: hasOverdue ? 'یادآوری اقساط سررسیدشده' : 'سررسید قسط نزدیک است',
      body: `${details}${extraCount > 0 ? `\nو ${extraCount.toLocaleString('fa-IR')} مورد دیگر` : ''}`
    })
    notification.on('click', () => {
      if (window.isDestroyed()) return
      if (window.isMinimized()) window.restore()
      window.show()
      window.focus()
      window.webContents.send('app:navigate', `/projects/${visible[0].projectId}`)
    })
    notification.show()
    for (const installment of due) notifiedInstallments.add(installment.id)
  } catch (error) {
    console.error('Unable to check installment notifications:', error)
  }
}

function createWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    icon: join(__dirname, '../../build/icon.png'), // فقط برای حالت توسعه؛ نسخه‌ی نصب‌شده آیکون خودش رو از electron-builder می‌گیره
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('Renderer process terminated:', {
      reason: details.reason,
      exitCode: details.exitCode
    })
  })
  mainWindow.webContents.on('unresponsive', () => {
    console.error('Renderer became unresponsive.')
  })
  mainWindow.webContents.on('responsive', () => {
    console.error('Renderer became responsive again.')
  })

  // لینک‌های خارجی (مثلاً یک آدرس وب) باید در مرورگر پیش‌فرض ویندوز باز شوند، نه داخل برنامه
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}

function createManagedWindow(): BrowserWindow {
  const window = createWindow()
  initializeWindowBehavior(window)
  return window
}

if (hasSingleInstanceLock) {
  app.on('second-instance', () => showMainWindow())
} else {
  app.quit()
}

if (hasSingleInstanceLock) app.whenReady().then(() => {
  initializeAppLogger()
  electronApp.setAppUserModelId('com.projectmanager.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // دیتابیس همین اول باز و در صورت نیاز ساخته می‌شه (فقط یک‌بار، در اولین اجرا)
  getDatabase()

  // ثبت IPC تمام Feature ها - هر Feature فایل مستقل خودش رو داره (src/main/ipc/*)
  registerAllIpcHandlers()

  // بک‌آپ خودکار روزانه - بدون توقف شروع برنامه (fire-and-forget)
  void runAutoBackupIfNeeded()
  setInterval(() => {
    void runAutoBackupIfNeeded()
  }, 6 * 60 * 60 * 1000)

  const mainWindow = createManagedWindow()
  setHolidayCalendarUpdateNotifier(() => {
    if (!mainWindow.isDestroyed()) mainWindow.webContents.send('calendar:holidaysUpdated')
  })
  const calendarYears = (): number[] => {
    const currentYear = new Date().getFullYear()
    return [currentYear, currentYear + 1]
  }
  startIranianHolidayCalendarSync(calendarYears())
  setInterval(() => startIranianHolidayCalendarSync(calendarYears()), 15 * 60 * 1000)
  notifyDueInstallments(mainWindow)
  setInterval(() => {
    if (!mainWindow.isDestroyed()) notifyDueInstallments(mainWindow)
  }, 60 * 60 * 1000)

  // آپدیت خودکار - فقط توی نسخه‌ی نصب‌شده‌ی واقعی معنی داره، نه حالت توسعه
  registerUpdaterIpc(mainWindow)
  if (!is.dev) {
    startMobileAccessServer()
    checkForUpdatesInBackground()
    setInterval(checkForUpdatesInBackground, UPDATE_CHECK_INTERVAL_MS)
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) {
      createManagedWindow()
    } else {
      showMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  stopMobileAccessServer()
})

app.on('child-process-gone', (_event, details) => {
  console.error('Electron child process terminated:', {
    type: details.type,
    reason: details.reason,
    exitCode: details.exitCode,
    serviceName: details.serviceName
  })
})
