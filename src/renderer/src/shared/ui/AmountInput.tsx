import { forwardRef } from 'react'

interface AmountInputProps {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  name?: string
  placeholder?: string
  id?: string
  'aria-label'?: string
}

function formatWithCommas(digits: string): string {
  if (!digits) return ''
  return Number(digits).toLocaleString('en-US')
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[^\d]/g, '')
}

export const AmountInput = forwardRef<HTMLInputElement, AmountInputProps>(
  ({ value, onChange, onBlur, name, placeholder, id, 'aria-label': ariaLabel }, ref) => (
    <input
      ref={ref}
      id={id}
      name={name}
      aria-label={ariaLabel}
      type="text"
      inputMode="numeric"
      dir="ltr"
      value={formatWithCommas(value)}
      onChange={(e) => onChange(normalizeDigits(e.target.value))}
      onBlur={onBlur}
      placeholder={placeholder}
      className="h-10 w-full rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3 text-left text-sm text-neutral-100 placeholder:text-neutral-500 transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/15"
    />
  )
)

AmountInput.displayName = 'AmountInput'
