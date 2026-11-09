import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronDown } from 'lucide-react'

export interface PageGuideContent {
  title: string
  steps: string[]
}

export function PageGuide({ guide }: { guide: PageGuideContent }): JSX.Element {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onMouseDown = (event: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-2 rounded-xl border border-neutral-700/80 bg-neutral-900/70 px-3 py-2 text-xs font-medium text-neutral-300 transition-colors hover:border-brand-400/30 hover:text-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60"
      >
        <BookOpen size={15} />
        راهنمای این بخش
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="region"
          aria-label={guide.title}
          className="absolute right-0 top-12 z-30 max-h-[calc(100vh-80px)] w-[min(360px,calc(100vw-40px))] overflow-y-auto rounded-2xl border border-neutral-700 bg-neutral-950 p-4 shadow-2xl shadow-black/40"
        >
          <p className="mb-2 text-sm font-semibold text-neutral-100">{guide.title}</p>
          <ol className="space-y-2 text-xs leading-5 text-neutral-400">
            {guide.steps.map((step, index) => (
              <li key={step} className="flex gap-2">
                <span className="font-semibold text-brand-300">{(index + 1).toLocaleString('fa-IR')}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
