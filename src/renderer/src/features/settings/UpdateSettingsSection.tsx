import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import type { UpdaterStatus } from '@renderer/env'

export function UpdateSettingsSection(): JSX.Element {
  const [version, setVersion] = useState<string>('')
  const [status, setStatus] = useState<UpdaterStatus | null>(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    window.api.getAppVersion().then(setVersion)
    const unsubscribe = window.api.onUpdateStatus((s) => {
      setStatus(s)
      if (s.status !== 'checking') setChecking(false)
    })
    return unsubscribe
  }, [])

  const handleCheck = async (): Promise<void> => {
    setChecking(true)
    setStatus({ status: 'checking' })
    const result = await window.api.checkForUpdate()
    if (!result.ok) {
      setChecking(false)
      setStatus({ status: 'error', message: result.error?.message ?? 'بررسی به‌روزرسانی ناموفق بود.' })
    }
  }

  const handleDownload = async (): Promise<void> => {
    setStatus({ status: 'downloading', percent: 0 })
    const result = await window.api.downloadUpdate()
    if (!result.ok) {
      setStatus({ status: 'error', message: result.error?.message ?? 'دانلود به‌روزرسانی ناموفق بود.' })
    }
  }

  const handleCancelDownload = async (): Promise<void> => {
    const result = await window.api.cancelUpdateDownload()
    if (!result.ok) {
      setStatus({ status: 'error', message: result.error?.message ?? 'لغو دانلود ناموفق بود.' })
    }
  }

  const releaseNotes = status?.status === 'available'
    ? status.releaseNotes
        ?.split(/\r?\n/)
        .map((line) => line.replace(/^#{1,6}\s+/, '').replace(/^\s*[-*]\s+/, '• '))
        .join('\n')
        .trim()
    : undefined

  return (
    <Card className="space-y-3">
      <h3 className="text-sm font-bold">به‌روزرسانی برنامه</h3>
      <p className="text-xs text-neutral-500">نسخه‌ی فعلی: {version || '...'}</p>

      {status?.status === 'checking' && (
        <p className="text-xs text-neutral-400">در حال بررسی نسخه‌ی جدید...</p>
      )}
      {status?.status === 'not-available' && (
        <p className="text-xs text-emerald-400">شما آخرین نسخه رو دارید.</p>
      )}
      {status?.status === 'available' && (
        <div className="space-y-2">
          <p className="text-xs text-amber-400">نسخه‌ی جدید ({status.version}) آماده‌ی دریافت است.</p>
          <section
            aria-label="تغییرات نسخه‌ی جدید"
            className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-white/[0.08] bg-black/20 p-3"
          >
            <h4 className="text-xs font-semibold text-neutral-200">تغییرات این نسخه</h4>
            <p className="whitespace-pre-wrap text-xs leading-5 text-neutral-400">
              {releaseNotes || 'برای این نسخه یادداشت انتشار ثبت نشده است.'}
            </p>
          </section>
          <Button onClick={() => void handleDownload()}>دریافت به‌روزرسانی</Button>
        </div>
      )}
      {status?.status === 'downloading' && (
        <div className="space-y-2">
          <p className="text-xs text-amber-400">در حال دانلود به‌روزرسانی... {status.percent}٪</p>
          <Button variant="secondary" onClick={() => void handleCancelDownload()}>لغو دانلود</Button>
        </div>
      )}
      {status?.status === 'downloaded' && (
        <div className="space-y-2">
          <p className="text-xs text-emerald-400">
            نسخه‌ی {status.version} آماده‌ی نصبه. با نصب، برنامه بسته و دوباره باز می‌شه.
          </p>
          <Button onClick={() => window.api.installUpdateNow()}>نصب و ری‌استارت</Button>
        </div>
      )}
      {status?.status === 'cancelled' && (
        <p className="text-xs text-neutral-400">دانلود به‌روزرسانی لغو شد.</p>
      )}
      {status?.status === 'error' && <p className="text-xs text-red-400">{status.message}</p>}

      <Button
        variant="secondary"
        onClick={() => void handleCheck()}
        disabled={checking || status?.status === 'downloading'}
      >
        {checking ? 'در حال بررسی...' : 'بررسی آپدیت جدید'}
      </Button>
    </Card>
  )
}
