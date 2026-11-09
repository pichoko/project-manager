import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { SecuritySettingsSection } from './SecuritySettingsSection'

export function GeneralSettingsSection(): JSX.Element {
  const [autoLaunch, setAutoLaunch] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    window.api.getAutoLaunch().then((v) => {
      setAutoLaunch(v)
      setLoaded(true)
    })
  }, [])

  const handleToggle = async (enabled: boolean): Promise<void> => {
    setAutoLaunch(enabled)
    await window.api.setAutoLaunch(enabled)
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
      <SecuritySettingsSection />
    </Card>
  )
}
