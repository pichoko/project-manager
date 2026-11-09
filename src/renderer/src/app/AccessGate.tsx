import { useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { LoginLogoScene } from './LoginLogoScene'
import { normalizePinDigits } from '@renderer/shared/pin'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'

interface AccessGateProps {
  checking?: boolean
  error?: string | null
  onRetry?: () => void
  onUnlock?: () => void
}

export function AccessGate({ checking = false, error, onRetry, onUnlock }: AccessGateProps): JSX.Element {
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showPin, setShowPin] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!onUnlock || checking || error || submitting) return
    if (pin.length < 6) {
      setMessage('رمز ورود کامل نیست.')
      return
    }
    setSubmitting(true)
    setMessage(null)
    try {
      const response = await window.api.verifyAccessPin(pin)
      if (!response.ok) {
        setMessage(response.error?.message ?? 'رمز ورود درست نیست.')
        setPin('')
        return
      }
      onUnlock()
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'تأیید رمز ورود ناموفق بود.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main dir="rtl" className="relative isolate min-h-screen overflow-hidden bg-[#0a0d13] text-neutral-100">
      <LoginLogoScene />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-5 py-5 sm:px-10 lg:justify-start lg:px-16">
        <section className="relative z-10 mx-auto w-full max-w-[440px] lg:mx-0">
          <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-[#111722] px-4 py-5 shadow-[0_12px_28px_rgba(0,0,0,0.24)] sm:px-6 sm:py-7">
            <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-brand-200/35 to-transparent" />
            {checking ? (
              <div className="flex min-h-56 flex-col items-center justify-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-brand-300" />
                <p role="status" className="text-sm text-neutral-400">در حال آماده‌سازی...</p>
              </div>
            ) : error ? (
              <div className="space-y-4 py-8 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-300/30 bg-brand-400/10 text-brand-100 shadow-[0_0_0_1px_rgba(116,166,255,0.12),inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <LockKeyhole size={20} />
                </span>
                <p role="alert" className="text-sm leading-6 text-rose-200">{error}</p>
                <Button type="button" className="w-full" onClick={onRetry}>
                  تلاش دوباره <ArrowLeft size={15} />
                </Button>
              </div>
            ) : (
              <form onSubmit={(event) => void submit(event)}>
                <div className="mb-7">
                  <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-300/20 bg-brand-400/10 text-brand-100 shadow-[0_0_0_1px_rgba(116,166,255,0.12),inset_0_1px_0_rgba(255,255,255,0.12)]">
                    <LockKeyhole size={18} />
                  </span>
                  <h1 className="text-xl font-semibold tracking-tight text-white">ورود به فضای کاری</h1>
                </div>

                <label className="relative block">
                  <span className="sr-only">رمز ورود</span>
                  <Input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="current-password"
                    autoFocus
                    dir="ltr"
                    value={pin}
                    onChange={(event) => {
                      setPin(normalizePinDigits(event.target.value))
                      setMessage(null)
                    }}
                    placeholder="رمز ورود"
                    className="access-gate-input h-12 border-white/5 pl-11 text-center text-base tracking-[0.45em] placeholder:tracking-normal focus:border-brand-300/30 focus:ring-brand-300/15"
                    aria-label="رمز ورود"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((visible) => !visible)}
                    aria-label={showPin ? 'پنهان‌کردن رمز' : 'نمایش رمز'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-neutral-500 transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/50"
                  >
                    {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </label>

                {message && <p role="alert" className="mt-3 text-center text-xs text-rose-300">{message}</p>}

                <Button
                  type="submit"
                  className="mt-4 h-12 w-full border border-brand-400/20 bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-[0_12px_30px_rgba(77,134,255,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] transition duration-200 hover:-translate-y-0.5 hover:from-brand-400 hover:to-brand-500 active:translate-y-0 disabled:opacity-60"
                  disabled={submitting || pin.length < 6}
                >
                  {submitting ? 'در حال بررسی...' : 'ورود'}
                  <ArrowLeft size={16} />
                </Button>

                <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-neutral-500">
                  <ShieldCheck size={14} className="text-brand-200" />
                  ورود امن
                </div>
              </form>
            )}
          </div>
        </section>

      </div>
    </main>
  )
}
