import { useEffect, useState } from 'react'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import { Download, FolderOpen, RefreshCw } from 'lucide-react'

export function LogsSettingsSection(): JSX.Element {
  const [logs, setLogs] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const response = await window.api.readApplicationLogs()
      if (!response.ok || response.data === undefined) {
        setError(response.error?.message ?? 'خواندن گزارش ناموفق بود.')
        return
      }
      setLogs(response.data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'خواندن گزارش ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const exportLogs = async (): Promise<void> => {
    setError(null)
    setMessage(null)
    try {
      const response = await window.api.exportApplicationLogs()
      if (!response.ok) {
        setError(response.error?.message ?? 'ذخیره‌ی گزارش ناموفق بود.')
        return
      }
      if (response.data) setMessage('گزارش برای ذخیره انتخاب شد.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیره‌ی گزارش ناموفق بود.')
    }
  }

  const openLogFolder = async (): Promise<void> => {
    setError(null)
    try {
      const response = await window.api.openApplicationLogs()
      if (!response.ok) setError(response.error?.message ?? 'بازکردن محل گزارش ناموفق بود.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازکردن محل گزارش ناموفق بود.')
    }
  }

  return (
    <Card className="space-y-3">
      <div>
        <h3 className="text-sm font-bold">گزارش خطا و کارکرد</h3>
        <p className="mt-1 text-xs leading-5 text-neutral-400">
          خطاهای فرایند اصلی و رابط برنامه به‌صورت محلی ثبت می‌شوند تا هنگام عیب‌یابی بتوانید آن‌ها را بررسی یا ارسال کنید.
          گزارش شامل جزئیات فنی خطا است؛ پیش از اشتراک‌گذاری، محتوایش را بازبینی کنید.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          تازه‌سازی
        </Button>
        <Button type="button" variant="secondary" onClick={() => void exportLogs()}>
          <Download size={14} />
          خروجی گزارش
        </Button>
        <Button type="button" variant="secondary" onClick={() => void openLogFolder()}>
          <FolderOpen size={14} />
          محل فایل
        </Button>
      </div>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {message && <p role="status" className="text-xs text-emerald-300">{message}</p>}
      <pre
        dir="ltr"
        aria-label="آخرین خطاهای ثبت‌شده"
        className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-[11px] leading-5 text-neutral-400"
      >
        {loading ? 'در حال بارگذاری گزارش...' : logs}
      </pre>
    </Card>
  )
}
