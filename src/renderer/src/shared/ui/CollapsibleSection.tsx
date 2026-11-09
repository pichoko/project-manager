import { useEffect, useId, useState, type ReactNode } from 'react'
import { BookOpen, ChevronDown, type LucideIcon } from 'lucide-react'

interface CollapsibleSectionProps {
  title: string
  description?: string
  guide?: string
  badge?: string | number
  icon?: LucideIcon
  children: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  nested?: boolean
}

export function CollapsibleSection({
  title,
  description,
  guide,
  badge,
  icon: Icon,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  nested = false
}: CollapsibleSectionProps): JSX.Element {
  const contentId = useId()
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const [hasOpened, setHasOpened] = useState(defaultOpen || open === true)
  const [guideOpen, setGuideOpen] = useState(false)
  const isOpen = open ?? internalOpen
  const sectionGuide = guide ?? description ?? `برای مشاهده و استفاده از بخش «${title}»، محتوا را باز کنید.`

  useEffect(() => {
    if (isOpen) setHasOpened(true)
  }, [isOpen])

  const toggle = (): void => {
    const nextOpen = !isOpen
    if (nextOpen) setHasOpened(true)
    if (open === undefined) setInternalOpen(nextOpen)
    onOpenChange?.(nextOpen)
  }

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border transition-all duration-200 ${
        nested
          ? isOpen
            ? 'border-sky-300/25 bg-[#101720] shadow-lg shadow-black/20 ring-1 ring-sky-300/[0.05]'
            : 'border-neutral-700/70 bg-neutral-950/35'
          : isOpen
            ? 'border-brand-400/30 bg-[#0d121b] shadow-xl shadow-black/20 ring-1 ring-brand-400/[0.06]'
            : 'border-neutral-800/80 bg-neutral-900/55 shadow-lg shadow-black/10'
      }`}
    >
      {isOpen && <span aria-hidden="true" className={`absolute inset-y-0 right-0 w-0.5 bg-gradient-to-b ${
        nested ? 'from-sky-300/70 via-sky-400/25' : 'from-brand-300/70 via-brand-400/25'
      } to-transparent`} />}
      <div className={`flex items-center gap-2 px-4 py-3 transition-colors ${
        isOpen
          ? nested ? 'bg-gradient-to-l from-sky-300/[0.07] to-transparent' : 'bg-gradient-to-l from-brand-400/[0.075] to-transparent'
          : 'hover:bg-neutral-800/35'
      }`}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={toggle}
          className="flex min-w-0 flex-1 items-center gap-3 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400/70"
        >
          {Icon && (
            <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl transition-colors ${
              isOpen
                ? nested ? 'bg-sky-300/15 text-sky-200' : 'bg-brand-400/15 text-brand-200'
                : nested ? 'bg-sky-300/10 text-sky-300' : 'bg-brand-400/10 text-brand-300'
            }`}>
              <Icon size={15} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className={`flex items-center gap-2 text-sm font-semibold ${isOpen ? 'text-white' : 'text-neutral-100'}`}>
              {title}
              {badge !== undefined && (
                <span className="rounded-lg bg-neutral-800 px-2 py-0.5 text-[10px] font-medium text-neutral-400">
                  {badge}
                </span>
              )}
            </span>
            {description && (
              <span className="mt-1 block text-xs leading-5 text-neutral-500">{description}</span>
            )}
          </span>
          <ChevronDown
            size={17}
            className={`flex-shrink-0 text-neutral-500 transition-transform duration-200 ${
              isOpen ? `rotate-180 ${nested ? 'text-sky-300' : 'text-brand-300'}` : ''
            }`}
          />
        </button>
        <button
          type="button"
          aria-expanded={guideOpen}
          aria-label={`راهنمای بخش ${title}`}
          title={`راهنمای بخش ${title}`}
          onClick={() => setGuideOpen((value) => !value)}
          className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 ${
            guideOpen ? 'bg-brand-400/10 text-brand-200' : 'text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200'
          }`}
        >
          <BookOpen size={15} />
        </button>
      </div>
      {guideOpen && (
        <p role="note" className="border-t border-neutral-800/70 bg-brand-400/[0.04] px-5 py-3 text-xs leading-5 text-neutral-300">
          {sectionGuide}
        </p>
      )}
      <div
        id={contentId}
        hidden={!isOpen}
        className={`border-t p-3.5 transition-colors sm:p-4 ${
          isOpen
            ? nested ? 'border-sky-300/15 bg-gradient-to-b from-[#090e15]/70 to-transparent' : 'border-brand-400/15 bg-gradient-to-b from-[#080c13]/70 to-transparent'
            : nested ? 'border-neutral-700/60' : 'border-neutral-800/70'
        }`}
      >
        {hasOpened && children}
      </div>
    </section>
  )
}
