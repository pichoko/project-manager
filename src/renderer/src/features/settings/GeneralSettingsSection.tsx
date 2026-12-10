import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { SecuritySettingsSection } from './SecuritySettingsSection'

export function GeneralSettingsSection(): JSX.Element {
  const [autoLaunch, setAutoLaunch] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [closeToTray, setCloseToTray] = useState(false)
  const [trayLoaded, setTrayLoaded] = useState(false)
  const [trayBusy, setTrayBusy] = useState(false)
  const [trayError, setTrayError] = useState<string | null>(null)

  useEffect(() => {
    window.api.getAutoLaunch().then((v) => {
      setAutoLaunch(v)
      setLoaded(true)
    })
    window.api.getCloseToTrayPreference().then((result) => {
      if (!result.ok || result.data === undefined) {
        setTrayError(result.error?.message ?? 'خواندن تنظیم بستن به سینی ناموفق بود.')
        setTrayLoaded(true)
        return
      }
      setCloseToTray(result.data)
      setTrayLoaded(true)
    }).catch((error: unknown) => {
      setTrayError(error instanceof Error ? error.message : 'خواندن تنظیم بستن به سینی ناموفق بود.')
      setTrayLoaded(true)
    })
  }, [])

  const handleToggle = async (enabled: boolean): Promise<void> => {
    setAutoLaunch(enabled)
    await window.api.setAutoLaunch(enabled)
  }

  const handleCloseToTrayToggle = async (enabled: boolean): Promise<void> => {
    setTrayBusy(true)
    setTrayError(null)
    try {
      const result = await window.api.setCloseToTrayPreference(enabled)
      if (result.ok && result.data !== undefined) {
        setCloseToTray(result.data)
      } else {
        setTrayError(result.error?.message ?? 'ذخیره‌ی تنظیم بستن به سینی ناموفق بود.')
      }
    } catch (error) {
      setTrayError(error instanceof Error ? error.message : 'ذخیره‌ی تنظیم بستن به سینی ناموفق بود.')
    } finally {
      setTrayBusy(false)
    }
  }

  return (
    <Card className="space-y-2">
      <h3 className="text-sm font-bold">تنظیمات عمومی</h3>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={autoLaunch}
          disabled={!loaded}
          onChange={(e) => handleToggle(e.target.checked)}
          className="h-4 w-4 accent-emerald-600"
        />
        اجرای خودکار برنامه هنگام روشن شدن ویندوز
      </label>
      <p className="text-xs text-neutral-500">
        فقط در نسخه‌ی نصب‌شده (نه حالت تست) اثر داره. هر وقت خواستید همین‌جا غیرفعالش کنید.
      </p>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={closeToTray}
          disabled={!trayLoaded || trayBusy}
          onChange={(e) => void handleCloseToTrayToggle(e.target.checked)}
          className="h-4 w-4 accent-emerald-600"
        />
        هنگام بستن پنجره، برنامه به سینی سیستم برود
      </label>
      <p className="text-xs text-neutral-500">
        برای فعال‌کردن، ابتدا رمز ورود را در تنظیمات امنیتی تعیین کنید. هنگام رفتن به سینی برنامه قفل می‌شود؛ برای خروج کامل، از منوی آیکون سینی «خروج کامل از برنامه» را بزنید.
      </p>
      {trayError && <p role="alert" className="text-xs text-rose-600">{trayError}</p>}
      <SecuritySettingsSection />
    </Card>
  )
}
