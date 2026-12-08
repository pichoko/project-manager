import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import ReactDOM from 'react-dom/client'
import {
  BarChart3,
  BriefcaseBusiness,
  CircleDollarSign,
  Clock3,
  Download,
  LogOut,
  RefreshCw,
  Wallet
} from 'lucide-react'
import { formatToman } from './shared/format'
import { formatJalaliYear, JALALI_MONTH_NAMES } from './shared/jalali'
import './index.css'

interface MobileDashboard {
  totalProjects: number
  activeProjects: number
  archivedProjects: number
  totalContractAmount: number
  totalReceived: number
  netReceived: number
  totalBalance: number
  projectsWithBalanceCount: number
  projectsNeedingAttention: Array<{
    id: string
    projectNumber: string
    ownerName: string
    projectName: string | null
    balance: number
  }>
  upcomingReminders: Array<{
    id: string
    title: string
    dueDate: string
    projectNumber: string | null
    projectName: string | null
    ownerName: string | null
  }>
}

interface MobilePayments {
  totalReceived: number
  totalRefunded: number
  stamperFeesPaid: number
  netReceived: number
  projectBalance: number
  yearlyNetReceived: Array<{ year: number; total: number }>
  monthly: Array<{ month: string; received: number; refunded: number; net: number }>
  paymentMethods: Array<{ name: string; total: number }>
  outstandingByReferrer: Array<{
    referrerName: string
    balance: number
    projectCount: number
    projects: Array<{
      projectNumber: string
      projectName: string | null
      ownerName: string
      balance: number
    }>
  }>
  refundsByProject?: Array<{
    projectId: string
    projectNumber: string
    projectName: string | null
    ownerName: string
    totalRefunded: number
    refundCount: number
  }>
}

type MobilePage = 'dashboard' | 'payments'

interface CachedValue<T> {
  data: T
  syncedAt: number
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

class MobileRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { ...init, credentials: 'same-origin', cache: 'no-store' })
  } catch {
    throw new MobileRequestError('اتصال به رایانه برقرار نیست.', 0)
  }
  const body = await response.json().catch(() => null) as ({ error?: string } & T) | null
  if (!response.ok) throw new MobileRequestError(body?.error ?? 'دریافت اطلاعات ناموفق بود.', response.status)
  if (!body) throw new MobileRequestError('پاسخ سرور معتبر نیست.', response.status)
  return body
}

const OFFLINE_DB = 'project-manager-mobile-cache'
const OFFLINE_STORE = 'snapshots'

function openOfflineDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(OFFLINE_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('بازکردن حافظه‌ی آفلاین ناموفق بود.'))
  })
}

async function readOfflineValue<T>(key: string): Promise<T | undefined> {
  const database = await openOfflineDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(OFFLINE_STORE, 'readonly')
    const request = transaction.objectStore(OFFLINE_STORE).get(key)
    request.onsuccess = () => resolve(request.result as T | undefined)
    request.onerror = () => reject(request.error ?? new Error('خواندن اطلاعات آفلاین ناموفق بود.'))
    transaction.oncomplete = () => database.close()
    transaction.onerror = () => database.close()
  })
}

async function writeOfflineValues(values: Array<[string, unknown]>): Promise<void> {
  const database = await openOfflineDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(OFFLINE_STORE, 'readwrite')
    const store = transaction.objectStore(OFFLINE_STORE)
    for (const [key, value] of values) store.put(value, key)
    transaction.oncomplete = () => {
      database.close()
      resolve()
    }
    transaction.onerror = () => {
      database.close()
      reject(transaction.error ?? new Error('ذخیره‌ی اطلاعات آفلاین ناموفق بود.'))
    }
    transaction.onabort = () => {
      database.close()
      reject(transaction.error ?? new Error('ذخیره‌ی اطلاعات آفلاین لغو شد.'))
    }
  })
}

async function clearOfflineValues(): Promise<void> {
  const database = await openOfflineDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(OFFLINE_STORE, 'readwrite')
    transaction.objectStore(OFFLINE_STORE).clear()
    transaction.oncomplete = () => {
      database.close()
      resolve()
    }
    transaction.onerror = () => {
      database.close()
      reject(transaction.error ?? new Error('پاک‌کردن اطلاعات آفلاین ناموفق بود.'))
    }
  })
}

function MobileApp(): JSX.Element {
  const [authenticated, setAuthenticated] = useState(false)
  const [checking, setChecking] = useState(true)
  const [pin, setPin] = useState('')
  const [page, setPage] = useState<MobilePage>('dashboard')
  const [dashboard, setDashboard] = useState<MobileDashboard | null>(null)
  const [payments, setPayments] = useState<MobilePayments | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installHelpOpen, setInstallHelpOpen] = useState(false)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches)
  const [offlineEnabled, setOfflineEnabled] = useState(false)
  const [offlineView, setOfflineView] = useState(false)
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<number | null>(null)
  const [offlineConfirmOpen, setOfflineConfirmOpen] = useState(false)
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const lastInteractionAt = useRef(Date.now())
  const offlineEnabledRef = useRef(false)

  const signOut = useCallback(() => {
    void requestJson('/api/mobile/logout', { method: 'POST' }).catch(() => undefined)
    void clearOfflineValues().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'پاک‌کردن اطلاعات آفلاین ناموفق بود.')
    })
    setAuthenticated(false)
    setOfflineEnabled(false)
    setOfflineView(false)
    setOfflineSyncedAt(null)
    setDashboard(null)
    setPayments(null)
  }, [])

  const loadPage = useCallback(async (selectedPage: MobilePage): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      if (selectedPage === 'dashboard') {
        const data = await requestJson<MobileDashboard>('/api/mobile/dashboard')
        setDashboard(data)
        setAuthenticated(true)
        setOfflineView(false)
        const syncedAt = Date.now()
        setOfflineSyncedAt(syncedAt)
        if (offlineEnabled) await writeOfflineValues([['dashboard', { data, syncedAt }]])
      } else {
        const data = await requestJson<MobilePayments>('/api/mobile/payments')
        setPayments(data)
        setAuthenticated(true)
        setOfflineView(false)
        const syncedAt = Date.now()
        setOfflineSyncedAt(syncedAt)
        if (offlineEnabled) await writeOfflineValues([['payments', { data, syncedAt }]])
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'دریافت اطلاعات ناموفق بود.'
      if (cause instanceof MobileRequestError && cause.status === 401) {
        setAuthenticated(false)
        setOfflineView(false)
        setDashboard(null)
        setPayments(null)
      } else if (offlineEnabledRef.current && (cause instanceof MobileRequestError && (cause.status === 0 || cause.status >= 500))) {
        try {
          const [cachedDashboard, cachedPayments] = await Promise.all([
            readOfflineValue<CachedValue<MobileDashboard>>('dashboard'),
            readOfflineValue<CachedValue<MobilePayments>>('payments')
          ])
          if (cachedDashboard || cachedPayments) {
            if (cachedDashboard) setDashboard(cachedDashboard.data)
            if (cachedPayments) setPayments(cachedPayments.data)
            const latestSync = Math.max(cachedDashboard?.syncedAt ?? 0, cachedPayments?.syncedAt ?? 0)
            setOfflineSyncedAt(latestSync || null)
            setOfflineView(true)
            setAuthenticated(true)
            setError('اتصال برقرار نیست؛ نسخه‌ی ذخیره‌شده نمایش داده می‌شود.')
          } else {
            setError(message)
          }
        } catch (cacheError) {
          setError(cacheError instanceof Error ? cacheError.message : message)
        }
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const [enabled, cachedDashboard, cachedPayments] = await Promise.all([
          readOfflineValue<boolean>('enabled'),
          readOfflineValue<CachedValue<MobileDashboard>>('dashboard'),
          readOfflineValue<CachedValue<MobilePayments>>('payments')
        ])
        if (!active) return
        offlineEnabledRef.current = enabled === true
        setOfflineEnabled(enabled === true)
        if (enabled === true && !navigator.onLine && (cachedDashboard || cachedPayments)) {
          if (cachedDashboard) setDashboard(cachedDashboard.data)
          if (cachedPayments) setPayments(cachedPayments.data)
          setOfflineSyncedAt(Math.max(cachedDashboard?.syncedAt ?? 0, cachedPayments?.syncedAt ?? 0))
          setOfflineView(true)
          setAuthenticated(true)
          setChecking(false)
          return
        }
        void loadPage('dashboard')
      } catch (cause) {
        if (!active) return
        setError(cause instanceof Error ? cause.message : 'خواندن تنظیمات آفلاین ناموفق بود.')
        void loadPage('dashboard')
      }
    })()
    return () => {
      active = false
    }
  }, [loadPage])

  useEffect(() => {
    if (!authenticated || offlineView) return
    const markInteraction = (): void => {
      lastInteractionAt.current = Date.now()
    }
    window.addEventListener('pointerdown', markInteraction, { passive: true })
    window.addEventListener('keydown', markInteraction)
    window.addEventListener('touchstart', markInteraction, { passive: true })
    const heartbeat = window.setInterval(() => {
      if (
        document.visibilityState !== 'visible' ||
        Date.now() - lastInteractionAt.current > 60_000
      ) return
      void requestJson('/api/mobile/heartbeat', { method: 'POST' }).catch((cause: unknown) => {
        if (cause instanceof MobileRequestError && cause.status === 401) {
          setAuthenticated(false)
          setDashboard(null)
          setPayments(null)
          return
        }
        setOfflineView(true)
        void loadPage(page)
      })
    }, 60_000)
    return () => {
      window.clearInterval(heartbeat)
      window.removeEventListener('pointerdown', markInteraction)
      window.removeEventListener('keydown', markInteraction)
      window.removeEventListener('touchstart', markInteraction)
    }
  }, [authenticated, loadPage, offlineView, page])

  useEffect(() => {
    if (!offlineView) return
    const refreshOnReconnect = (): void => {
      if (navigator.onLine) void loadPage(page)
    }
    window.addEventListener('online', refreshOnReconnect)
    const retry = window.setInterval(refreshOnReconnect, 30_000)
    return () => {
      window.removeEventListener('online', refreshOnReconnect)
      window.clearInterval(retry)
    }
  }, [loadPage, offlineView, page])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((cause: unknown) => {
      setError(cause instanceof Error ? `آماده‌سازی نصب وب‌اپ ناموفق بود: ${cause.message}` : 'آماده‌سازی نصب وب‌اپ ناموفق بود.')
    })
  }, [])

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event): void => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    const onAppInstalled = (): void => {
      setInstalled(true)
      setInstallPrompt(null)
      setInstallHelpOpen(false)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  const installApp = async (): Promise<void> => {
    if (!installPrompt) {
      setInstallHelpOpen((open) => !open)
      return
    }
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setInstallPrompt(null)
  }

  const handleLogin = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await requestJson('/api/mobile/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      })
      setPin('')
      setAuthenticated(true)
      setChecking(false)
      await loadPage('dashboard')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ورود ناموفق بود.')
      setLoading(false)
    }
  }

  const selectPage = (selectedPage: MobilePage): void => {
    setPage(selectedPage)
    void loadPage(selectedPage)
  }

  const enableOfflineAccess = async (): Promise<void> => {
    try {
      const syncedAt = Date.now()
      const values: Array<[string, unknown]> = [['enabled', true]]
      if (dashboard) values.push(['dashboard', { data: dashboard, syncedAt }])
      if (payments) values.push(['payments', { data: payments, syncedAt }])
      await writeOfflineValues(values)
      offlineEnabledRef.current = true
      setOfflineEnabled(true)
      setOfflineSyncedAt(syncedAt)
      setOfflineConfirmOpen(false)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'فعال‌کردن دسترسی آفلاین ناموفق بود.')
    }
  }

  const disableOfflineAccess = async (): Promise<void> => {
    try {
      await clearOfflineValues()
      offlineEnabledRef.current = false
      setOfflineEnabled(false)
      setOfflineView(false)
      setOfflineSyncedAt(null)
      setOfflineConfirmOpen(false)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'پاک‌کردن اطلاعات آفلاین ناموفق بود.')
    }
  }

  if (checking) {
    return <main className="mx-auto flex min-h-full max-w-lg items-center justify-center px-5 text-sm text-neutral-400">در حال بررسی نشست...</main>
  }

  if (!authenticated) {
    return (
      <main className="mx-auto flex min-h-full max-w-lg items-center px-5 py-10">
        <section className="w-full rounded-3xl border border-white/10 bg-neutral-900/80 p-6 shadow-2xl shadow-black/30">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-400/10 text-brand-200">
            <BriefcaseBusiness size={22} />
          </div>
          <h1 className="text-xl font-bold text-neutral-100">دسترسی موبایل</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-400">برای مشاهده‌ی داشبورد و گزارش پرداخت‌ها، PIN برنامه را وارد کنید.</p>
          <form onSubmit={(event) => void handleLogin(event)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="mobile-pin" className="mb-2 block text-xs text-neutral-300">PIN برنامه</label>
              <input
                autoComplete="current-password"
                dir="ltr"
                id="mobile-pin"
                inputMode="numeric"
                maxLength={12}
                pattern="[0-9]{6,12}"
                required
                type="password"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
                className="h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-center text-lg tracking-[0.4em] text-neutral-100 outline-none focus:border-brand-300/50 focus:ring-2 focus:ring-brand-300/20"
              />
            </div>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <button type="submit" disabled={loading} className="h-12 w-full rounded-xl bg-brand-500 font-semibold text-white transition hover:bg-brand-400 disabled:opacity-50">
              {loading ? 'در حال ورود...' : 'ورود امن'}
            </button>
          </form>
          <p className="mt-5 text-center text-[11px] leading-5 text-neutral-500">این صفحه فقط خواندنی است و فقط از طریق شبکه‌ی خصوصی در دسترس خواهد بود.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="mx-auto min-h-full max-w-lg px-4 pb-8 pt-5">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-brand-300">مدیریت پروژه</p>
          <h1 className="mt-1 text-xl font-bold text-neutral-100">{page === 'dashboard' ? 'داشبورد' : 'پرداخت‌ها'}</h1>
        </div>
        <div className="flex items-center gap-2">
          {!installed && (
            <button type="button" onClick={() => void installApp()} className="flex h-10 items-center gap-1.5 rounded-xl border border-brand-300/20 bg-brand-300/[0.08] px-2.5 text-[11px] font-medium text-brand-100">
              <Download size={15} />
              نصب اپ
            </button>
          )}
          <button type="button" onClick={signOut} aria-label="خروج امن" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-neutral-300">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {installHelpOpen && (
        <aside role="note" className="mb-3 rounded-xl border border-brand-300/15 bg-brand-300/[0.06] p-3 text-xs leading-6 text-neutral-300">
          {isIos
            ? 'در Safari دکمه‌ی اشتراک‌گذاری را بزنید و «افزودن به صفحه‌ی اصلی» را انتخاب کنید.'
            : 'از منوی مرورگر گزینه‌ی «نصب برنامه» یا «افزودن به صفحه‌ی اصلی» را انتخاب کنید.'}
        </aside>
      )}

      <nav aria-label="صفحات موبایل" className="mb-4 grid grid-cols-2 rounded-xl border border-white/[0.08] bg-black/20 p-1">
        <button type="button" aria-current={page === 'dashboard' ? 'page' : undefined} onClick={() => selectPage('dashboard')} className={`rounded-lg px-3 py-2.5 text-sm ${page === 'dashboard' ? 'bg-brand-400/15 font-semibold text-brand-100' : 'text-neutral-400'}`}>داشبورد</button>
        <button type="button" aria-current={page === 'payments' ? 'page' : undefined} onClick={() => selectPage('payments')} className={`rounded-lg px-3 py-2.5 text-sm ${page === 'payments' ? 'bg-brand-400/15 font-semibold text-brand-100' : 'text-neutral-400'}`}>پرداخت‌ها</button>
      </nav>

      <div className="mb-3 flex min-h-8 items-center justify-between">
        <p className="text-[11px] text-neutral-500">
          {offlineView
            ? `آفلاین · آخرین همگام‌سازی: ${offlineSyncedAt ? new Date(offlineSyncedAt).toLocaleString('fa-IR') : 'نامشخص'}`
            : offlineSyncedAt
              ? `فقط مشاهده · همگام‌سازی: ${new Date(offlineSyncedAt).toLocaleString('fa-IR')}`
              : 'فقط مشاهده · به‌روزرسانی زنده با درخواست'}
        </p>
        <button type="button" disabled={loading} onClick={() => void loadPage(page)} aria-label="به‌روزرسانی اطلاعات" className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-neutral-300 hover:bg-white/[0.06] disabled:opacity-50">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          تازه‌سازی
        </button>
      </div>
      {error && <p role="alert" className="mb-3 rounded-xl border border-rose-300/15 bg-rose-400/5 p-3 text-sm text-rose-200">{error}</p>}
      {offlineView && (
        <p role="status" className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] p-3 text-xs leading-5 text-amber-100">
          این داده‌ها روی گوشی ذخیره شده‌اند و ممکن است قدیمی باشند. با اتصال دوباره‌ی Tailscale، صفحه را تازه‌سازی کنید.
        </p>
      )}
      <section className="mb-3 rounded-xl border border-white/[0.08] bg-neutral-900/50 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-neutral-200">دسترسی آفلاین</p>
              <p className="mt-1 text-[10px] leading-4 text-neutral-500">
                {offlineEnabled ? 'خلاصه‌های دریافت‌شده روی این گوشی نگهداری می‌شوند.' : 'به‌صورت پیش‌فرض خاموش است.'}
              </p>
            </div>
            {offlineEnabled ? (
              <button type="button" onClick={() => void disableOfflineAccess()} className="shrink-0 rounded-lg border border-rose-300/15 px-3 py-2 text-[10px] text-rose-200">خاموش و پاک‌کردن</button>
            ) : (
              <button type="button" onClick={() => setOfflineConfirmOpen(true)} className="shrink-0 rounded-lg border border-brand-300/20 bg-brand-300/[0.08] px-3 py-2 text-[10px] text-brand-100">فعال‌سازی</button>
            )}
          </div>
      </section>
      {offlineConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="offline-confirm-title" className="w-full max-w-sm rounded-2xl border border-amber-300/20 bg-neutral-900 p-5 shadow-2xl">
            <h2 id="offline-confirm-title" className="text-sm font-bold text-neutral-100">فعال‌سازی ذخیره‌ی آفلاین؟</h2>
            <p className="mt-3 text-xs leading-6 text-amber-100">
              خلاصه‌ی داشبورد و پرداخت‌ها روی این گوشی ذخیره می‌شود. در حالت آفلاین PIN دوباره بررسی نمی‌شود؛ هرکس به این گوشی دسترسی داشته باشد ممکن است این اطلاعات را ببیند. با خروج از حساب یا خاموش‌کردن این گزینه، داده‌های ذخیره‌شده پاک می‌شوند.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOfflineConfirmOpen(false)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-neutral-300">انصراف</button>
              <button type="button" onClick={() => void enableOfflineAccess()} className="rounded-lg bg-amber-300 px-3 py-2 text-xs font-semibold text-neutral-950">فعال‌سازی و ذخیره</button>
            </div>
          </section>
        </div>
      )}
      {loading && !dashboard && !payments ? (
        <p role="status" className="py-12 text-center text-sm text-neutral-400">در حال بارگذاری...</p>
      ) : page === 'dashboard' && dashboard ? (
        <DashboardView data={dashboard} />
      ) : page === 'payments' && payments ? (
        <PaymentsView data={payments} />
      ) : null}
      <p className="mt-6 text-center text-[10px] text-neutral-600">اتصال امن خصوصی · داده‌ها روی رایانه‌ی شما می‌مانند</p>
    </main>
  )
}

function DashboardView({ data }: { data: MobileDashboard }): JSX.Element {
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-3">
        <MobileMetric label="کل پروژه‌ها" value={data.totalProjects.toLocaleString('fa-IR')} icon={BriefcaseBusiness} />
        <MobileMetric label="پروژه‌های فعال" value={data.activeProjects.toLocaleString('fa-IR')} icon={BarChart3} />
        <MobileMetric label="خالص دریافتی" value={formatToman(data.netReceived)} icon={CircleDollarSign} />
        <MobileMetric label="مطالبات باز" value={formatToman(data.totalBalance)} icon={Wallet} />
        <MobileMetric label="مبلغ قراردادها" value={formatToman(data.totalContractAmount)} />
        <MobileMetric label="مجموع دریافتی" value={formatToman(data.totalReceived)} icon={CircleDollarSign} />
      </section>
      <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-4">
        <h2 className="text-sm font-semibold text-neutral-100">مطالبات نیازمند توجه</h2>
        <p className="mt-1 text-[11px] text-neutral-500">{data.projectsWithBalanceCount.toLocaleString('fa-IR')} پروژه دارای مانده</p>
        <div className="mt-3 space-y-2">
          {data.projectsNeedingAttention.length ? data.projectsNeedingAttention.map((project) => (
            <div key={project.id} className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-neutral-200">{project.projectName || project.ownerName}</p>
                <p className="mt-0.5 text-[10px] text-neutral-500">پرونده {project.projectNumber}</p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-amber-200">{formatToman(project.balance)}</span>
            </div>
          )) : <p className="py-2 text-xs text-neutral-500">مطالبه‌ی بازی ثبت نشده است.</p>}
        </div>
      </section>
      <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-100"><Clock3 size={15} className="text-sky-300" />یادآورهای پیش‌رو</h2>
        <div className="mt-3 space-y-2">
          {data.upcomingReminders.length ? data.upcomingReminders.map((item) => (
            <div key={item.id} className="border-t border-white/[0.06] pt-2.5">
              <p className="text-xs font-medium text-neutral-200">{item.title}</p>
              <p className="mt-1 text-[10px] text-neutral-500">{item.projectNumber ? `پرونده ${item.projectNumber} · ` : ''}{item.dueDate}</p>
            </div>
          )) : <p className="py-2 text-xs text-neutral-500">یادآور پیش‌رویی ثبت نشده است.</p>}
        </div>
      </section>
    </div>
  )
}

function PaymentsView({ data }: { data: MobilePayments }): JSX.Element {
  const [refundsExpanded, setRefundsExpanded] = useState(false)
  const months = data.monthly.slice(-6)
  const maxMonthly = Math.max(1, ...months.map((month) => month.received))
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-3">
        <MobileMetric label="دریافتی خالص" value={formatToman(data.netReceived)} icon={Wallet} />
        <MobileMetric label="مجموع دریافتی" value={formatToman(data.totalReceived)} icon={CircleDollarSign} />
        <MobileMetric label="مانده‌ی مطالبات" value={formatToman(data.projectBalance)} icon={BarChart3} />
        <button
          type="button"
          aria-expanded={refundsExpanded}
          onClick={() => setRefundsExpanded((expanded) => !expanded)}
          className="min-w-0 rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-3.5 text-right transition-colors hover:border-rose-300/20 hover:bg-rose-300/[0.04]"
        >
          <span className="block text-[11px] text-neutral-400">مجموع استرداد</span>
          <span className="mt-2 block break-words text-sm font-bold text-rose-300">{formatToman(data.totalRefunded)}</span>
          <span className="mt-1 block text-[10px] text-neutral-500">نمایش پروژه‌ها</span>
        </button>
        <MobileMetric label="پرداختی مهر" value={formatToman(data.stamperFeesPaid)} />
      </section>
      {refundsExpanded && (
        <section className="rounded-2xl border border-rose-300/15 bg-neutral-900/70 p-4">
          <h2 className="text-sm font-semibold text-neutral-100">پروژه‌های دارای استرداد</h2>
          <div className="mt-3 space-y-2">
            {data.refundsByProject?.length ? data.refundsByProject.map((project) => (
              <div key={project.projectId} className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-neutral-200">پرونده‌ی {project.projectNumber} · {project.projectName || project.ownerName}</p>
                  <p className="mt-1 text-[10px] text-neutral-500">{project.refundCount.toLocaleString('fa-IR')} استرداد</p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-rose-300">{formatToman(project.totalRefunded)}</span>
              </div>
            )) : <p className="text-xs text-neutral-500">پروژه‌ای با استرداد ثبت‌شده وجود ندارد.</p>}
          </div>
        </section>
      )}
      <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-4">
        <h2 className="text-sm font-semibold text-neutral-100">دریافتی خالص سالانه</h2>
        <p className="mt-1 text-[10px] text-neutral-500">پس از کسر استردادها و دستمزد مهر</p>
        <div className="mt-3 space-y-2.5">
          {data.yearlyNetReceived.length ? data.yearlyNetReceived.slice(0, 6).map((item) => (
            <div key={item.year} className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-2.5">
              <span className="text-xs text-neutral-300">{formatJalaliYear(item.year)}</span>
              <span className="text-xs font-semibold text-emerald-200">{formatToman(item.total)}</span>
            </div>
          )) : <p className="text-xs text-neutral-500">دریافتی ثبت نشده است.</p>}
        </div>
      </section>
      <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-4">
        <h2 className="text-sm font-semibold text-neutral-100">روند دریافت ماهانه</h2>
        <div className="mt-4 flex h-32 items-end gap-2">
          {months.map((month) => {
            const [year, monthNumber] = month.month.split('-').map(Number)
            const label = `${JALALI_MONTH_NAMES[monthNumber - 1]?.slice(0, 3) ?? ''} ${String(year).slice(-2)}`
            return (
              <div key={month.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[8px] text-neutral-500">{formatToman(month.received)}</span>
                <div className="flex h-20 w-full items-end rounded-t bg-white/[0.03]">
                  <div className="w-full rounded-t bg-emerald-400/70" style={{ height: `${Math.max(3, month.received / maxMonthly * 100)}%` }} />
                </div>
                <span className="text-[8px] text-neutral-500">{label}</span>
              </div>
            )
          })}
        </div>
      </section>
      <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-4">
        <h2 className="text-sm font-semibold text-neutral-100">مانده به تفکیک ارجاع‌دهنده</h2>
        <div className="mt-3 space-y-3">
          {data.outstandingByReferrer.length ? data.outstandingByReferrer.map((group) => (
            <div key={group.referrerName} className="border-t border-white/[0.06] pt-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-xs text-neutral-200">{group.referrerName}</span>
                <span className="shrink-0 text-xs font-semibold text-amber-200">{formatToman(group.balance)}</span>
              </div>
              <p className="mt-1 text-[10px] text-neutral-500">{group.projectCount.toLocaleString('fa-IR')} پروژه</p>
              {group.projects.map((project) => (
                <p key={`${project.projectNumber}-${project.ownerName}`} className="mt-1 flex justify-between gap-2 text-[10px] text-neutral-500">
                  <span className="truncate">{project.projectNumber} · {project.projectName || project.ownerName}</span>
                  <span className="shrink-0">{formatToman(project.balance)}</span>
                </p>
              ))}
            </div>
          )) : <p className="text-xs text-neutral-500">مطالبه‌ی بازی ثبت نشده است.</p>}
        </div>
      </section>
    </div>
  )
}

function MobileMetric({
  label,
  value,
  icon: Icon
}: {
  label: string
  value: string
  icon?: typeof Wallet
}): JSX.Element {
  return (
    <article className="min-w-0 rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[10px] text-neutral-400">{label}</p>
        {Icon && <Icon size={14} className="shrink-0 text-brand-300" />}
      </div>
      <p className="mt-2 break-words text-sm font-bold text-neutral-100">{value}</p>
    </article>
  )
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <MobileApp />
)
