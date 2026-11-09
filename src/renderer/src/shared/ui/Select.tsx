import { SelectHTMLAttributes, forwardRef } from 'react'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`h-10 w-full rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3 text-sm text-neutral-100 transition-all duration-200 ease-out hover:border-white/10 focus:border-brand-400 focus:outline-none focus:shadow-[0_0_0_4px_rgba(110,154,248,0.08)] focus:ring-2 focus:ring-brand-400/15 active:translate-y-px ${className}`}
      {...props}
    >
      {children}
    </select>
  )
)

Select.displayName = 'Select'
