import type { LucideIcon } from 'lucide-react'
import { Card } from './Card'

interface MetricCardProps {
  label: string
  value: string | number
  detail?: string
  icon?: LucideIcon
  accentClassName?: string
  className?: string
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accentClassName = 'text-neutral-100',
  className = ''
}: MetricCardProps): JSX.Element {
  return (
    <Card className={`min-w-0 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-neutral-400 sm:text-xs">{label}</p>
          <p className={`mt-2 break-words text-base font-bold tracking-tight sm:text-lg ${accentClassName}`}>
            {value}
          </p>
          {detail && <p className="mt-1.5 text-[10px] leading-5 text-neutral-500 sm:text-[11px]">{detail}</p>}
        </div>
        {Icon && (
          <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-white/[0.04] bg-white/[0.035] ${accentClassName}`}>
            <Icon size={17} />
          </span>
        )}
      </div>
    </Card>
  )
}
