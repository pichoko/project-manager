import type { ReactNode } from 'react'

interface InlineQuestionProps {
  title: string
  description: string
  tone?: 'amber' | 'red'
  children: ReactNode
}

const toneClasses = {
  amber: 'border-amber-300/20 bg-amber-300/[0.045]',
  red: 'border-red-300/20 bg-red-300/[0.045]'
}

export function InlineQuestion({
  title,
  description,
  tone = 'amber',
  children
}: InlineQuestionProps): JSX.Element {
  return (
    <section role="group" aria-label={title} className={`rounded-xl border p-3 ${toneClasses[tone]}`}>
      <h3 className="text-xs font-semibold text-neutral-200">{title}</h3>
      <p className="mt-1 text-[10px] leading-5 text-neutral-500">{description}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </section>
  )
}
