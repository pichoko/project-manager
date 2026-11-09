import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Briefcase,
  Calculator,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Wallet,
  type LucideIcon
} from 'lucide-react'
import type { ProjectRecord } from '@renderer/env'

interface PaletteCommand {
  id: string
  label: string
  detail: string
  keywords: string
  icon: LucideIcon
  run: () => void
}

type PaletteItem = {
  kind: 'command' | 'project'
  id: string
  label: string
  detail: string
  icon: LucideIcon
  run: () => void
}

/** جستجوی سراسری و فرمان‌های پرتکرار برنامه (Ctrl+K) */
export function GlobalSearch(): JSX.Element {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProjectRecord[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const requestIdRef = useRef(0)
  const q = query.trim()

  const commands: PaletteCommand[] = [
    { id: 'dashboard', label: 'داشبورد', detail: 'نمای کلی فضای کاری', keywords: 'خانه home', icon: LayoutDashboard, run: () => navigate('/dashboard') },
    { id: 'projects', label: 'پروژه‌ها', detail: 'جستجو و مدیریت پرونده‌ها', keywords: 'پرونده projects', icon: Briefcase, run: () => navigate('/projects') },
    { id: 'new-project', label: 'ثبت پروژه‌ی جدید', detail: 'ساخت پرونده', keywords: 'افزودن create new', icon: Plus, run: () => navigate('/projects/new') },
    { id: 'reminders', label: 'یادآورها', detail: 'پیگیری کارها و موعدها', keywords: 'پیگیری tasks', icon: Bell, run: () => navigate('/reminders') },
    { id: 'payments', label: 'پرداخت‌ها', detail: 'وضعیت دریافت‌ها و مطالبات', keywords: 'مالی finance', icon: Wallet, run: () => navigate('/payments') },
    { id: 'reports', label: 'گزارش‌ها', detail: 'گزارش‌گیری و خروجی', keywords: 'report csv', icon: BarChart3, run: () => navigate('/reports') },
    { id: 'settings', label: 'تنظیمات', detail: 'تنظیمات برنامه', keywords: 'preferences', icon: Settings, run: () => navigate('/settings') },
    { id: 'calculator', label: 'باز کردن ماشین‌حساب', detail: 'محاسبه‌ی سریع', keywords: 'calculator حساب', icon: Calculator, run: () => window.dispatchEvent(new Event('manageos:open-calculator')) }
  ]
  const filteredCommands = commands.filter((command) =>
    !q || `${command.label} ${command.keywords}`.toLocaleLowerCase().includes(q.toLocaleLowerCase())
  )
  const paletteItems: PaletteItem[] = [
    ...filteredCommands.map((command) => ({
      kind: 'command' as const,
      id: command.id,
      label: command.label,
      detail: command.detail,
      icon: command.icon,
      run: command.run
    })),
    ...results.map((project) => ({
      kind: 'project' as const,
      id: project.id,
      label: project.projectName || project.ownerName,
      detail: `پرونده‌ی ${project.projectNumber}${project.city ? ` · ${project.city}` : ''}`,
      icon: Briefcase,
      run: () => navigate(`/projects/${project.id}`)
    }))
  ]

  useEffect(() => {
    const requestId = ++requestIdRef.current
    if (!q) {
      setResults([])
      setError(null)
      setLoading(false)
      return
    }
    setResults([])
    setLoading(true)
    const timer = window.setTimeout(() => {
      setError(null)
      window.api.searchProjects(q).then((response) => {
        if (requestId !== requestIdRef.current) return
        if (response.ok && response.data) {
          setResults(response.data.slice(0, 8))
          setError(null)
        } else {
          setResults([])
          setError(response.error?.message ?? 'جستجو ناموفق بود.')
        }
      }).catch((cause: unknown) => {
        if (requestId !== requestIdRef.current) return
        setResults([])
        setError(cause instanceof Error ? cause.message : 'جستجو ناموفق بود.')
      }).finally(() => {
        if (requestId === requestIdRef.current) setLoading(false)
      })
    }, 200)
    return () => window.clearTimeout(timer)
  }, [q])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setQuery('')
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => setActiveIndex(0), [q, results.length])

  const closePalette = (): void => {
    requestIdRef.current += 1
    setOpen(false)
    setQuery('')
    setResults([])
    setLoading(false)
    setError(null)
    window.requestAnimationFrame(() => triggerRef.current?.focus())
  }

  const runItem = (item: PaletteItem): void => {
    item.run()
    closePalette()
  }

  return (
    <div className="w-full max-w-md">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setQuery('')
          setOpen(true)
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="باز کردن جستجو و فرمان‌ها"
        className="group flex h-10 w-full items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 text-right text-xs text-neutral-400 backdrop-blur-md transition duration-200 hover:border-brand-300/20 hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/45"
      >
        <Search size={15} className="flex-shrink-0 text-neutral-500 transition-colors group-hover:text-neutral-200" />
        <span className="min-w-0 flex-1 truncate">جستجو یا اجرای فرمان...</span>
        <kbd dir="ltr" className="rounded border border-white/10 bg-black/20 px-1.5 py-0.5 text-[10px] text-neutral-500">Ctrl K</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh] sm:pt-[16vh]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePalette()
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="جستجو و اجرای فرمان"
            className="w-full max-w-xl overflow-hidden rounded-xl border border-white/5 bg-neutral-900/85 shadow-2xl shadow-black/45 backdrop-blur-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4">
              <Search size={17} className="flex-shrink-0 text-neutral-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    closePalette()
                  } else if (event.key === 'ArrowDown' && paletteItems.length > 0) {
                    event.preventDefault()
                    setActiveIndex((index) => (index + 1) % paletteItems.length)
                  } else if (event.key === 'ArrowUp' && paletteItems.length > 0) {
                    event.preventDefault()
                    setActiveIndex((index) => (index - 1 + paletteItems.length) % paletteItems.length)
                  } else if (event.key === 'Enter' && paletteItems[activeIndex]) {
                    event.preventDefault()
                    runItem(paletteItems[activeIndex])
                  }
                }}
                aria-label="جستجوی پروژه یا فرمان"
                placeholder="نام پروژه یا فرمان را بنویسید..."
                className="h-14 min-w-0 flex-1 bg-transparent text-sm text-neutral-100 outline-none placeholder:text-neutral-500"
              />
              <button type="button" onClick={closePalette} className="rounded border border-white/10 px-1.5 py-1 text-[10px] text-neutral-500 transition hover:bg-white/[0.08] hover:text-neutral-200">Esc</button>
            </div>

            <div className="max-h-[min(60vh,480px)] overflow-y-auto p-2">
              {q && (loading || error || (results.length === 0 && filteredCommands.length === 0)) && (
                <p className={`px-3 py-3 text-center text-xs ${error ? 'text-rose-300' : 'text-neutral-500'}`} role={error ? 'alert' : 'status'}>
                  {loading ? 'در حال جستجو...' : error ?? 'نتیجه‌ای پیدا نشد.'}
                </p>
              )}
              {paletteItems.length > 0 && (
                <>
                  <p className="px-3 pb-1 pt-2 text-[10px] font-medium text-neutral-500">{q ? 'فرمان‌ها و پرونده‌ها' : 'فرمان‌های سریع'}</p>
                  <ul className="space-y-1">
                    {paletteItems.map((item, index) => {
                      const Icon = item.icon
                      return (
                        <li key={`${item.kind}-${item.id}`}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => runItem(item)}
                            className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition duration-150 hover:translate-x-[-2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/40 ${
                              activeIndex === index ? 'border-brand-400/20 bg-brand-500/[0.08]' : 'border-transparent hover:bg-white/[0.05]'
                            }`}
                          >
                            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.04] text-neutral-300">
                              <Icon size={15} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-medium text-neutral-100">{item.label}</span>
                              <span className="mt-0.5 block truncate text-[10px] text-neutral-500">{item.detail}</span>
                            </span>
                            {item.kind === 'command' ? <ArrowUpRight size={14} className="text-neutral-600 group-hover:text-neutral-300" /> : <span className="text-[10px] text-neutral-500">باز کردن</span>}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
            </div>
            <footer className="flex items-center justify-between border-t border-white/[0.08] px-4 py-2 text-[10px] text-neutral-500">
              <span>↑↓ جابه‌جایی <span className="px-1 text-neutral-700">·</span> Enter اجرا</span>
              <span>Esc بستن</span>
            </footer>
          </section>
        </div>
      )}
    </div>
  )
}
