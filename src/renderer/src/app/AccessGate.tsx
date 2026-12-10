import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { LoginLogoScene } from './LoginLogoScene'
import { normalizePinDigits } from '@renderer/shared/pin'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'

interface AccessGateProps {
  checking?: boolean
  error?: string | null
  pinLength?: number | null
  onRetry?: () => void
  onUnlock?: () => void
}

interface PinVerificationAttempt {
  value: string
  showError: boolean
}

export function AccessGate({ checking = false, error, pinLength, onRetry, onUnlock }: AccessGateProps): JSX.Element {
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const pinRef = useRef('')
  const activeAttemptRef = useRef<PinVerificationAttempt | null>(null)
  const queuedAttemptRef = useRef<PinVerificationAttempt | null>(null)
  const verify = useCallback(async (value: string, showError = false): Promise<void> => {
    if (!onUnlock || checking || error || !value || value.length > 12) return
    const activeAttempt = activeAttemptRef.current
    if (activeAttempt) {
      if (activeAttempt.value === value) {
        if (showError) {
          activeAttempt.showError = true
          setSubmitting(true)
        }
      } else {
        queuedAttemptRef.current = { value, showError }
      }
      return
    }

    const attempt: PinVerificationAttempt = { value, showError }
    activeAttemptRef.current = attempt
    if (showError) setSubmitting(true)
    try {
      const response = await window.api.verifyAccessPin(value)
      const currentPin = pinRef.current
      const stillCurrent = currentPin === value
      const currentPinExtendsAttempt = !showError && currentPin.startsWith(value)
      if (response.ok && (stillCurrent || currentPinExtendsAttempt)) {
        onUnlock()
      } else if (!response.ok && attempt.showError && stillCurrent) {
        setMessage(response.error?.message ?? 'رمز ورود درست نیست.')
      }
    } catch (cause) {
      if (attempt.showError && pinRef.current === value) {
        setMessage(cause instanceof Error ? cause.message : 'تأیید رمز ورود ناموفق بود.')
      }
    } finally {
      if (activeAttemptRef.current === attempt) activeAttemptRef.current = null
      if (attempt.showError) setSubmitting(false)

      const queuedAttempt = queuedAttemptRef.current
      queuedAttemptRef.current = null
      if (queuedAttempt) {
        void verify(queuedAttempt.value, queuedAttempt.showError)
      } else {
        const currentPin = pinRef.current
        if (pinLength && currentPin.length >= pinLength) {
          const currentCandidate = currentPin.slice(0, pinLength)
          if (currentCandidate !== value) void verify(currentCandidate)
        }
      }
    }
  }, [checking, error, onUnlock, pinLength])

  useEffect(() => {
    if (pinLength && pin.length === pinLength) void verify(pin)
  }, [pin, pinLength, verify])

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    void verify(pin, true)
  }

  return (
    <main dir="rtl" className="relative isolate min-h-screen overflow-hidden bg-[#08090b] text-neutral-100">
      <LoginLogoScene />

      {checking ? (
        <div role="status" aria-label="در حال آماده‌سازی" className="absolute bottom-10 left-1/2 z-10 h-7 w-7 -translate-x-1/2 animate-spin rounded-full border-2 border-white/15 border-t-rose-300" />
      ) : error ? (
        <section className="absolute bottom-8 left-1/2 z-10 w-[min(92vw,440px)] -translate-x-1/2 rounded-2xl border border-rose-200/15 bg-black/70 p-4 text-center shadow-2xl backdrop-blur-xl">
          <p role="alert" className="text-sm leading-6 text-rose-100">{error}</p>
          <Button type="button" className="mt-3 w-full" onClick={onRetry}>
            تلاش دوباره <ArrowLeft size={15} />
          </Button>
        </section>
      ) : (
        <form
          onSubmit={submit}
          className="absolute bottom-7 left-1/2 z-10 w-[min(92vw,360px)] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
        >
          {message && <p role="alert" className="mb-2 rounded-xl border border-rose-200/10 bg-black/75 px-3 py-2 text-center text-xs text-rose-200 backdrop-blur-xl">{message}</p>}
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#101114]/80 p-2 shadow-[0_18px_70px_rgba(0,0,0,0.65),0_0_40px_rgba(180,20,34,0.12)] backdrop-blur-2xl">
            <label className="min-w-0 flex-1">
              <span className="sr-only">رمز ورود</span>
              <Input
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                autoFocus
                maxLength={12}
                dir="ltr"
                value={pin}
                onChange={(event) => {
                  const normalizedPin = normalizePinDigits(event.target.value)
                  pinRef.current = normalizedPin
                  setPin(normalizedPin)
                  setMessage(null)
                }}
                className="access-gate-input h-12 border-white/[0.07] bg-transparent text-center text-lg tracking-[0.55em] focus:border-rose-200/35 focus:ring-rose-200/15"
                aria-label="رمز ورود"
              />
            </label>
            <button
              type="submit"
              aria-label={submitting ? 'در حال بررسی رمز' : 'ورود'}
              title="ورود"
              disabled={submitting || pin.length === 0}
              className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl border border-rose-200/20 bg-gradient-to-br from-rose-500 to-red-800 text-white shadow-[0_6px_22px_rgba(195,22,38,0.3)] transition hover:from-rose-400 hover:to-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft size={18} />
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
