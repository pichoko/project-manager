import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  Calculator,
  Check,
  Clipboard,
  Copy,
  Delete,
  X
} from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import {
  evaluateCalculatorExpression,
  formatCalculatorExpression,
  formatCalculatorNumber
} from '@renderer/shared/calculatorMath'

const calculatorKeys = [
  { label: '۷', value: '7' },
  { label: '۸', value: '8' },
  { label: '۹', value: '9' },
  { label: '÷', value: '÷' },
  { label: '۴', value: '4' },
  { label: '۵', value: '5' },
  { label: '۶', value: '6' },
  { label: '×', value: '×' },
  { label: '۱', value: '1' },
  { label: '۲', value: '2' },
  { label: '۳', value: '3' },
  { label: '−', value: '-' },
  { label: '۰', value: '0' },
  { label: '٫', value: '.' },
  { label: '%', value: '%' },
  { label: '+', value: '+' }
]

export function FloatingCalculator(): JSX.Element {
  const [open, setOpen] = useState(false)
  const [expression, setExpression] = useState('')
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [clipboardMessage, setClipboardMessage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  useEffect(() => {
    const openFromCommand = (): void => setOpen(true)
    window.addEventListener('manageos:open-calculator', openFromCommand)
    return () => window.removeEventListener('manageos:open-calculator', openFromCommand)
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node
      if (!panelRef.current?.contains(target) && !(target instanceof Element && target.closest('[data-calculator-trigger]'))) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const updateExpression = (value: string): void => {
    setExpression(value)
    setResult(null)
    setError(null)
    setClipboardMessage(null)
  }

  const handleExpressionChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget
    const cursor = input.selectionStart ?? input.value.length
    const nextExpression = input.value.replace(/,/g, '')
    const digitsBeforeCursor = input.value.slice(0, cursor).replace(/,/g, '').length
    const nextCursor = formatCalculatorExpression(nextExpression.slice(0, digitsBeforeCursor)).length

    updateExpression(nextExpression)
    window.requestAnimationFrame(() => {
      if (inputRef.current === input) input.setSelectionRange(nextCursor, nextCursor)
    })
  }

  const append = (value: string): void => {
    updateExpression(expression + value)
    inputRef.current?.focus()
  }

  const calculate = (): void => {
    try {
      setResult(formatCalculatorNumber(evaluateCalculatorExpression(expression)))
      setError(null)
    } catch (cause) {
      setResult(null)
      setError(cause instanceof Error ? cause.message : 'خطا در محاسبه')
    }
  }

  const copyResult = async (): Promise<void> => {
    if (result === null) {
      setClipboardMessage('اول عبارت را محاسبه کنید.')
      return
    }
    const response = await window.api.writeClipboardText(result)
    setClipboardMessage(response.ok ? 'نتیجه کپی شد.' : response.error?.message ?? 'کپی انجام نشد.')
  }

  const pasteFromClipboard = async (): Promise<void> => {
    const response = await window.api.readClipboardText()
    if (!response.ok || response.data === undefined) {
      setClipboardMessage(response.error?.message ?? 'خواندن کلیپ‌بورد انجام نشد.')
      return
    }
    updateExpression(expression + response.data)
    setClipboardMessage('متن از کلیپ‌بورد اضافه شد.')
    inputRef.current?.focus()
  }

  const useResult = (): void => {
    if (result !== null) updateExpression(result)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault()
      calculate()
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return createPortal(
    <>
      <button
        type="button"
        data-calculator-trigger
        aria-label={open ? 'بستن ماشین‌حساب' : 'باز کردن ماشین‌حساب'}
        aria-expanded={open}
        title="ماشین‌حساب"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-6 left-6 z-[80] flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-neutral-900/65 text-brand-100 shadow-lg shadow-black/30 backdrop-blur-xl transition duration-200 hover:-translate-y-1 hover:border-brand-200/40 hover:bg-neutral-800/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
      >
        {open ? <X size={21} /> : <Calculator size={22} />}
      </button>

      {open && (
        <div
          ref={panelRef}
          dir="rtl"
          role="dialog"
          aria-label="ماشین‌حساب"
          className="fixed bottom-24 left-6 z-[80] w-[min(350px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-white/15 bg-neutral-950/80 shadow-2xl shadow-black/50 backdrop-blur-2xl"
        >
          <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
              <Calculator size={16} className="text-emerald-300" />
              ماشین‌حساب
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-800 hover:text-neutral-100"
            >
              <X size={16} />
            </button>
          </div>

          <div className="space-y-3 p-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.045] p-3 shadow-inner shadow-white/[0.025] backdrop-blur-lg">
              <input
                ref={inputRef}
                value={formatCalculatorExpression(expression)}
                onChange={handleExpressionChange}
                onKeyDown={handleKeyDown}
                aria-label="عبارت ماشین‌حساب"
                dir="ltr"
                inputMode="decimal"
                placeholder="مثلاً 1250000 × 0.09"
                className="w-full bg-transparent text-left text-lg text-neutral-100 outline-none placeholder:text-neutral-600"
              />
              <div className="mt-2 flex min-h-7 items-center justify-between gap-2" dir="ltr">
                <span aria-live="polite" className={`truncate text-xs ${error ? 'text-red-300' : 'text-neutral-500'}`}>
                  {error ?? clipboardMessage ?? '\u00a0'}
                </span>
                {result !== null && (
                  <button
                    type="button"
                    onClick={useResult}
                    title="قرار دادن نتیجه در عبارت"
                    className="flex-shrink-0 text-lg font-semibold text-emerald-300 hover:text-emerald-200"
                  >
                    {result}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2" dir="ltr">
              <button
                type="button"
                onClick={() => {
                  updateExpression('')
                  inputRef.current?.focus()
                }}
                className="h-10 rounded-xl border border-red-200/10 bg-red-300/[0.08] text-sm font-semibold text-red-200 backdrop-blur-md transition duration-150 hover:-translate-y-0.5 hover:bg-red-300/[0.14] active:translate-y-0"
              >
                AC
              </button>
              <button
                type="button"
                onClick={() => {
                  updateExpression(expression.slice(0, -1))
                  inputRef.current?.focus()
                }}
                aria-label="حذف نویسه‌ی آخر"
                className="flex h-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05] text-neutral-100 backdrop-blur-md transition duration-150 hover:-translate-y-0.5 hover:bg-white/[0.09] active:translate-y-0"
              >
                <Delete size={16} />
              </button>
              <KeyButton label="(" onClick={() => append('(')} />
              <KeyButton label=")" onClick={() => append(')')} />

              {calculatorKeys.map(({ label, value }) => (
                <KeyButton key={value} label={label} onClick={() => append(value)} />
              ))}

              <KeyButton label="00" onClick={() => append('00')} />
              <KeyButton label="=" onClick={calculate} />
              <button
                type="button"
                onClick={calculate}
                className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-100/25 bg-emerald-300/85 text-sm font-bold text-neutral-950 shadow-lg shadow-emerald-950/20 backdrop-blur-md transition duration-150 hover:-translate-y-0.5 hover:bg-emerald-200 active:translate-y-0"
              >
                <Check size={16} />
                محاسبه
              </button>
            </div>

            <div className="flex gap-2 border-t border-neutral-800 pt-3">
              <Button type="button" variant="secondary" className="h-9 flex-1 py-0 text-xs" onClick={pasteFromClipboard}>
                <Clipboard size={14} />
                پیست
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-9 flex-1 py-0 text-xs"
                onClick={copyResult}
                disabled={result === null}
              >
                <Copy size={14} />
                کپی نتیجه
              </Button>
            </div>
            <p className="text-center text-[10px] text-neutral-600">
              صفحه‌کلید: Enter برای محاسبه · Ctrl+C / Ctrl+V برای کپی و پیست
            </p>
          </div>
        </div>
      )}
    </>,
    document.body
  )
}

function KeyButton({ label, onClick }: { label: string; onClick: () => void }): JSX.Element {
  const isOperator = ['÷', '×', '+', '−', '-', '%'].includes(label)
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 rounded-xl border text-sm font-medium backdrop-blur-md transition duration-150 hover:-translate-y-0.5 active:translate-y-0 ${
        isOperator
          ? 'border-emerald-200/10 bg-emerald-300/[0.08] text-emerald-100 hover:bg-emerald-300/[0.15]'
          : 'border-white/[0.07] bg-white/[0.035] text-neutral-100 hover:bg-white/[0.08]'
      }`}
    >
      {label}
    </button>
  )
}
