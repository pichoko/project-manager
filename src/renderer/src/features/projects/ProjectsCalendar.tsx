import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { daysInJalaliMonth, JALALI_MONTH_NAMES, todayAsIso, toGregorian, toJalali } from '@renderer/shared/jalali'
import { isIranianNonWorkingDate, useIranianHolidays } from '@renderer/shared/useIranianHolidays'
import type { ProjectRecord } from '@renderer/env'

const weekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']
const persianDigits = '۰۱۲۳۴۵۶۷۸۹'

function toPersian(value: number): string {
  return String(value).replace(/\d/g, (digit) => persianDigits[Number(digit)])
}

function toIsoDate(year: number, month: number, day: number): string {
  const date = toGregorian(year, month, day)
  return `${date.gy}-${String(date.gm).padStart(2, '0')}-${String(date.gd).padStart(2, '0')}`
}

export function ProjectsCalendar({
  projects,
  archivedStatusId,
  onOpenProject
}: {
  projects: ProjectRecord[]
  archivedStatusId?: string
  onOpenProject: (id: string) => void
}): JSX.Element {
  const today = todayAsIso()
  const todayDate = toJalali(...today.split('-').map(Number) as [number, number, number])
  const [year, setYear] = useState(todayDate.jy)
  const [month, setMonth] = useState(todayDate.jm)
  const [selectedDate, setSelectedDate] = useState(today)

  const projectsByDate = useMemo(() => {
    const grouped = new Map<string, ProjectRecord[]>()
    for (const project of projects) {
      const date = project.statusDate
        ? project.statusDate.slice(0, 10)
        : project.statusId === archivedStatusId
          ? null
          : calendarDateFromCreation(project.createdAt)
      if (!date) continue
      const group = grouped.get(date) ?? []
      group.push(project)
      grouped.set(date, group)
    }
    return grouped
  }, [projects, archivedStatusId])

  const monthStart = toGregorian(year, month, 1)
  const monthEnd = toGregorian(year, month, daysInJalaliMonth(year, month))
  const holidays = useIranianHolidays([...new Set([monthStart.gy, monthEnd.gy])])
  const firstWeekday = (new Date(Date.UTC(monthStart.gy, monthStart.gm - 1, monthStart.gd)).getUTCDay() + 1) % 7
  const dayCount = daysInJalaliMonth(year, month)
  const totalCells = Math.ceil((firstWeekday + dayCount) / 7) * 7
  const days = [
    ...Array.from({ length: firstWeekday }, () => null as number | null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
    ...Array.from({ length: totalCells - firstWeekday - dayCount }, () => null as number | null)
  ]
  const dayProjects = projectsByDate.get(selectedDate) ?? []

  const moveMonth = (amount: number): void => {
    const date = new Date(year, month - 1 + amount, 1)
    setYear(date.getFullYear())
    setMonth(date.getMonth() + 1)
    setSelectedDate('')
  }

  const goToToday = (): void => {
    setYear(todayDate.jy)
    setMonth(todayDate.jm)
    setSelectedDate(today)
  }

  return (
    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,0.85fr)_minmax(280px,1.15fr)]">
      <Card className="p-2.5 sm:p-3">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="ماه قبل"
            onClick={() => moveMonth(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            <ChevronRight size={17} />
          </button>
          <div className="text-center">
            <h2 className="text-sm font-semibold text-neutral-100">
              {JALALI_MONTH_NAMES[month - 1]} {toPersian(year)}
            </h2>
            <p className="mt-1 text-[10px] text-neutral-500">تاریخ آخرین تغییر وضعیت؛ پروژه‌های بدون سابقه بر اساس روز ثبت</p>
          </div>
          <button
            type="button"
            aria-label="ماه بعد"
            onClick={() => moveMonth(1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            <ChevronLeft size={17} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
          {weekdays.map((day, index) => (
            <span key={`${day}-${index}`} className="py-1 text-center text-[10px] font-medium text-neutral-500">
              {day}
            </span>
          ))}
          {days.map((day, index) => {
            if (day === null) return <span key={`empty-${index}`} />
            const date = toIsoDate(year, month, day)
            const count = projectsByDate.get(date)?.length ?? 0
            const selected = date === selectedDate
            const isNonWorking = isIranianNonWorkingDate(date, holidays.dates)
            return (
              <button
                key={date}
                type="button"
                aria-label={`${toPersian(day)}${isNonWorking ? '، تعطیل یا غیرکاری' : ''}، ${count.toLocaleString('fa-IR')} پروژه`}
                aria-pressed={selected}
                title={isNonWorking ? 'تعطیل رسمی یا روز غیرکاری' : undefined}
                onClick={() => setSelectedDate(date)}
                className={`relative flex aspect-square min-h-7 flex-col items-center justify-center rounded-md text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 ${
                  selected
                    ? `bg-emerald-500 text-neutral-950 ${isNonWorking ? 'ring-1 ring-rose-400' : ''}`
                    : date === today
                      ? `border border-emerald-400/50 ${isNonWorking ? 'text-rose-300' : 'text-emerald-200'} hover:bg-emerald-400/10`
                      : isNonWorking
                        ? 'text-rose-300 hover:bg-rose-400/10'
                        : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                {toPersian(day)}
                {count > 0 && (
                  <span className={`absolute bottom-1 h-1 w-1 rounded-full ${selected ? 'bg-neutral-950' : 'bg-sky-300'}`} />
                )}
                {isNonWorking && count === 0 && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-rose-400" />}
              </button>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800 pt-2.5">
          <span className="flex items-center gap-1.5 text-[10px] text-neutral-500">
            <i className="h-2 w-2 rounded-full bg-sky-300" />
            پرونده‌ی ثبت‌شده
          </span>
          <span className="flex items-center gap-1.5 text-[10px] text-neutral-500">
            <i className="h-2 w-2 rounded-full bg-rose-400" />
            تعطیل رسمی یا پنجشنبه/جمعه
          </span>
          <Button type="button" variant="secondary" className="py-1.5 text-xs" onClick={goToToday}>
            امروز
          </Button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-neutral-800 pt-2">
          <p role="status" className={`text-[10px] ${
            holidays.status === 'error' ? 'text-amber-300' : 'text-neutral-500'
          }`}>
            {holidays.status === 'loading'
              ? 'در حال بررسی تقویم تعطیلات...'
              : holidays.status === 'error'
                ? 'به‌روزرسانی آنلاین در دسترس نیست؛ از داده‌ی ذخیره‌شده استفاده می‌شود.'
                : 'تقویم تعطیلات به‌روز است.'}
          </p>
          <Button
            type="button"
            variant="ghost"
            className="shrink-0 gap-1 py-1.5 text-[10px] text-brand-200"
            disabled={holidays.refreshing || holidays.status === 'loading'}
            onClick={() => void holidays.refresh()}
          >
            <RefreshCw size={12} className={holidays.refreshing ? 'animate-spin' : ''} />
            {holidays.refreshing || holidays.status === 'loading' ? 'در حال بررسی' : 'به‌روزرسانی تعطیلات'}
          </Button>
        </div>
      </Card>

      <Card className="min-h-[220px] p-3">
        <div className="mb-3 flex items-center justify-between gap-3 border-b border-neutral-800 pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays size={15} className="text-emerald-300" />
              <h2 className="text-sm font-semibold text-neutral-100">پروژه‌های این روز</h2>
            </div>
            {selectedDate && <p className="mt-1 text-xs text-neutral-500"><DualDate date={selectedDate} /></p>}
          </div>
          <span className="rounded-lg bg-neutral-800 px-2 py-1 text-xs text-neutral-400">
            {dayProjects.length.toLocaleString('fa-IR')}
          </span>
        </div>
        {!selectedDate ? (
          <p className="py-12 text-center text-sm text-neutral-500">برای دیدن پرونده‌ها یک روز را انتخاب کنید.</p>
        ) : dayProjects.length === 0 ? (
          <p className="py-12 text-center text-sm text-neutral-500">پروژه‌ای در این روز ثبت نشده است.</p>
        ) : (
          <ul className="max-h-[260px] space-y-1 overflow-y-auto pr-0.5">
            {dayProjects.map((project) => (
              <li key={project.id}>
                <button
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-md border border-neutral-800 bg-neutral-950/45 px-2.5 py-2 text-right transition-colors hover:border-brand-400/30 hover:bg-neutral-800/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-emerald-300">{project.projectNumber}</span>
                    <span className="mt-0.5 block truncate text-xs text-neutral-200">مالک: {project.ownerName}</span>
                    {project.quotaDeductorName && (
                      <span className="mt-0.5 block truncate text-[10px] text-neutral-500">کسر سهمیه: {project.quotaDeductorName}</span>
                    )}
                  </span>
                  <ChevronLeft size={15} className="flex-shrink-0 text-neutral-600" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function calendarDateFromCreation(createdAt: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(createdAt)) return createdAt
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
