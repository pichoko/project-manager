import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'
import { normalizePinDigits } from '@renderer/shared/pin'
import { KeyRound, ShieldCheck, ShieldOff } from 'lucide-react'

export function SecuritySettingsSection(): JSX.Element {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loadStatus = async (): Promise<void> => {
    setError(null)
    try {
      const result = await window.api.getAccessPinStatus()
      if (result.ok && result.data) setConfigured(result.data.pinConfigured)
      else setError(result.error?.message ?? 'وضعیت رمز برنامه دریافت نشد.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'وضعیت رمز برنامه دریافت نشد.')
    }
  }

  useEffect(() => {
    void loadStatus()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (configured === null || busy) return
    setMessage(null)
    setError(null)
    if (newPin.length < 6) {
      setError('رمز جدید باید بین ۶ تا ۱۲ رقم باشد.')
      return
    }
    if (newPin !== confirmation) {
      setError('تکرار رمز با رمز جدید یکسان نیست.')
      return
    }
    setBusy(true)
    try {
      const result = configured
        ? await window.api.changeAccessPin(currentPin, newPin)
        : await window.api.setupAccessPin(newPin)
      if (!result.ok) {
        setError(result.error?.message ?? 'ذخیره‌ی رمز ناموفق بود.')
        return
      }
      setConfigured(true)
      setCurrentPin('')
      setNewPin('')
      setConfirmation('')
      setMessage(configured ? 'رمز ورود با موفقیت تغییر کرد.' : 'رمز ورود فعال شد؛ از اجرای بعدی برای ورود به برنامه لازم است.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیره‌ی رمز ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const removePin = async (): Promise<void> => {
    if (busy || !configured) return
    setMessage(null)
    setError(null)
    if (currentPin.length < 6) {
      setError('برای غیرفعال‌کردن رمز، رمز فعلی را وارد کنید.')
      return
    }
    setBusy(true)
    try {
      const result = await window.api.removeAccessPin(currentPin)
      if (!result.ok) {
        setError(result.error?.message ?? 'غیرفعال‌کردن رمز ناموفق بود.')
        return
      }
      setConfigured(false)
      setCurrentPin('')
      setNewPin('')
      setConfirmation('')
      setMessage('رمز ورود غیرفعال شد.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'غیرفعال‌کردن رمز ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-400/10 text-brand-300">
          <KeyRound size={17} />
        </span>
        <div>
          <h4 className="text-sm font-semibold">قفل رمز ورود</h4>
          <p className="mt-1 text-xs leading-5 text-neutral-500">
            {configured
              ? 'برای بازشدن برنامه پس از اجرای مجدد، رمز ورود لازم است.'
              : 'با فعال‌کردن رمز، در شروع بعدی برنامه صفحه‌ی ورود نمایش داده می‌شود.'}
          </p>
        </div>
      </div>

      {configured === null ? (
        <p role="status" className="text-xs text-neutral-400">در حال بررسی وضعیت رمز...</p>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="space-y-3">
          {configured && (
            <label className="block">
              <span className="mb-1.5 block text-xs text-neutral-400">رمز فعلی</span>
              <Input
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                dir="ltr"
                value={currentPin}
                onChange={(event) => setCurrentPin(normalizePinDigits(event.target.value))}
                className="max-w-sm"
                aria-label="رمز فعلی"
              />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs text-neutral-400">{configured ? 'رمز جدید' : 'رمز ورود'}</span>
              <Input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                dir="ltr"
                value={newPin}
                onChange={(event) => setNewPin(normalizePinDigits(event.target.value))}
                aria-label={configured ? 'رمز جدید' : 'رمز ورود'}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-neutral-400">تکرار رمز جدید</span>
              <Input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                dir="ltr"
                value={confirmation}
                onChange={(event) => setConfirmation(normalizePinDigits(event.target.value))}
                aria-label="تکرار رمز جدید"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || configured === null}>
              <ShieldCheck size={15} />
              {busy ? 'در حال ذخیره...' : configured ? 'تغییر رمز' : 'فعال‌کردن رمز'}
            </Button>
            {configured && (
              <Button type="button" variant="danger" disabled={busy} onClick={() => void removePin()}>
                <ShieldOff size={15} />
                غیرفعال‌کردن رمز
              </Button>
            )}
          </div>
        </form>
      )}

      {error && <p role="alert" className="text-xs leading-5 text-rose-300">{error}</p>}
      {message && <p role="status" className="text-xs leading-5 text-emerald-300">{message}</p>}
      <p className="text-[11px] leading-5 text-neutral-600">
        رمز ۶ تا ۱۲ رقمی است و با رمزنگاری ویندوز ذخیره می‌شود. این قفل ورود، جایگزین رمزگذاری فایل‌های داده یا حساب کاربری ویندوز نیست.
      </p>
    </section>
  )
}
