import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { isIranianNonWorkingDate, useIranianHolidays } from '@renderer/shared/useIranianHolidays'
import {
  daysInJalaliMonth,
  JALALI_MONTH_NAMES,
  todayAsIso,
  toGregorian,
  toJalali
} from '@renderer/shared/jalali'
import type { ReminderRecord } from '@renderer/env'

const weekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']
const persianDigits = '۰۱۲۳۴۵۶۷۸۹'

function toPersian(value: number): string {
  return String(value).replace(/\d/g, (digit) => persianDigits[Number(digit)])
}

function toIsoDate(year: number, month: number, day: number): string {
  const date = toGregorian(year, month, day)
  return `${date.gy}-${String(date.gm).padStart(2, '0')}-${String(date.gd).padStart(2, '0')}`
}

export function ReminderCalendar(): JSX.Element {
  const today = todayAsIso()
  const todayJalali = toJalali(...today.split('-').map(Number) as [number, number, number])
  const [visibleYear, setVisibleYear] = useState(todayJalali.jy)
  const [visibleMonth, setVisibleMonth] = useState(todayJalali.jm)
  const [selectedDate, setSelectedDate] = useState(today)
  const [reminders, setReminders] = useState<ReminderRecord[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = async (): Promise<void> => {
      try {
        const response = await window.api.listReminders()
        if (!active) return
        if (!response.ok || !response.data) {
          setError(response.error?.message ?? 'بارگذاری یادآورها ناموفق بود.')
          return
        }
        setReminders(response.data)
        setError(null)
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'بارگذاری یادآورها ناموفق بود.')
      }
    }
    const refresh = (): void => { void load() }
    void load()
    window.addEventListener('manageos:reminders-changed', refresh)
    return () => {
      active = false
      window.removeEventListener('manageos:reminders-changed', refresh)
    }
  }, [])

  const monthStart = toGregorian(visibleYear, visibleMonth, 1)
  const monthEnd = toGregorian(visibleYear, visibleMonth, daysInJalaliMonth(visibleYear, visibleMonth))
  const holidays = useIranianHolidays([...new Set([monthStart.gy, monthEnd.gy])])
  const firstWeekday = (new Date(Date.UTC(monthStart.gy, monthStart.gm - 1, monthStart.gd)).getUTCDay() + 1) % 7
  const dayCount = daysInJalaliMonth(visibleYear, visibleMonth)
  const calendarDays = [
    ...Array.from({ length: firstWeekday }, () => null as number | null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
    ...Array.from({ length: 42 - firstWeekday - dayCount }, () => null as number | null)
  ]
  const remindersByDate = useMemo(() => {
    const grouped = new Map<string, ReminderRecord[]>()
    for (const reminder of reminders) {
      const group = grouped.get(reminder.dueDate) ?? []
      group.push(reminder)
      grouped.set(reminder.dueDate, group)
    }
    return grouped
  }, [reminders])
  const selectedReminders = remindersByDate.get(selectedDate) ?? []

  const moveMonth = (amount: number): void => {
    const next = new Date(visibleYear, visibleMonth - 1 + amount, 1)
    setVisibleYear(next.getFullYear())
    setVisibleMonth(next.getMonth() + 1)
    setSelectedDate('')
  }

  return (
    <CollapsibleSection
      title="تقویم شمسی یادآورها"
      description="توزیع پیگیری‌ها را در ماه ببینید و یادآورهای هر روز را انتخاب کنید."
      guide="ماه را با کنترل‌های تقویم عوض کنید؛ روزهای دارای نشان، یادآور دارند و عدد کنار آن تعدادشان را نشان می‌دهد. انتخاب روز، فهرست موارد همان تاریخ را برای مرور سریع نمایش می‌دهد."
      icon={CalendarDays}
    >
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <Card>
          <div className="mb-4 flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" aria-label="ماه قبل" onClick={() => moveMonth(-1)} className="h-9 w-9 p-0 text-neutral-400">
              <ChevronRight size={17} />
            </Button>
            <div className="text-center">
              <h2 className="text-sm font-semibold text-neutral-100">
                {JALALI_MONTH_NAMES[visibleMonth - 1]} {toPersian(visibleYear)}
              </h2>
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-neutral-500">
                <RefreshCw size={10} /> {reminders.length.toLocaleString('fa-IR')} یادآور
              </span>
            </div>
            <Button type="button" variant="ghost" aria-label="ماه بعد" onClick={() => moveMonth(1)} className="h-9 w-9 p-0 text-neutral-400">
              <ChevronLeft size={17} />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {weekdays.map((day, index) => (
              <span key={`${day}-${index}`} className="py-2 text-center text-[10px] font-medium text-neutral-500">
                {day}
              </span>
            ))}
            {calendarDays.map((day, index) => {
              if (day === null) return <span key={`empty-${index}`} />
              const date = toIsoDate(visibleYear, visibleMonth, day)
              const dayReminders = remindersByDate.get(date) ?? []
              const isSelected = selectedDate === date
              const isToday = today === date
              const isNonWorking = isIranianNonWorkingDate(date, holidays.dates)
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={`${toPersian(day)}${isNonWorking ? '، تعطیل یا غیرکاری' : ''}، ${dayReminders.length.toLocaleString('fa-IR')} یادآور`}
                  aria-pressed={isSelected}
                  title={isNonWorking ? 'تعطیل رسمی یا روز غیرکاری' : undefined}
                  onClick={() => setSelectedDate(date)}
                  className={`relative flex aspect-square min-h-9 flex-col items-center justify-center rounded-xl text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 ${
                    isSelected
                      ? `bg-brand-500 text-white shadow-sm shadow-brand-950/30 ${isNonWorking ? 'ring-1 ring-rose-400' : ''}`
                      : isToday
                        ? `border border-brand-400/50 ${isNonWorking ? 'text-rose-300' : 'text-brand-200'} hover:bg-brand-400/10`
                        : isNonWorking
                          ? 'text-rose-300 hover:bg-rose-400/10'
                          : 'text-neutral-300 hover:bg-neutral-800'
                  }`}
                >
                  {toPersian(day)}
                  {dayReminders.length > 0 && (
                    <span
                      className={`absolute bottom-1 h-1 w-1 rounded-full ${
                        isSelected ? 'bg-neutral-950' : dayReminders.some((item) => item.priority === 'high' && item.status === 'pending') ? 'bg-rose-400' : 'bg-emerald-400'
                      }`}
                    />
                  )}
                  {isNonWorking && dayReminders.length === 0 && (
                    <span className="absolute bottom-1 h-1 w-1 rounded-full bg-rose-400" />
                  )}
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 border-t border-neutral-800 pt-3 text-[10px] text-neutral-500">
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-400" /> یادآور ثبت‌شده</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-400" /> پیگیری فوری</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-300" /> تعطیل رسمی یا پنجشنبه/جمعه</span>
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

        <Card className="min-h-[300px]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-neutral-500">یادآورهای روز</p>
              {selectedDate ? <h3 className="mt-1 text-sm font-semibold text-neutral-100"><DualDate date={selectedDate} /></h3> : <h3 className="mt-1 text-sm text-neutral-500">یک روز را انتخاب کنید</h3>}
            </div>
            <Button variant="secondary" className="py-2 text-xs" onClick={() => {
              setVisibleYear(todayJalali.jy)
              setVisibleMonth(todayJalali.jm)
              setSelectedDate(today)
            }}>
              امروز
            </Button>
          </div>
          {error ? (
            <p role="alert" className="py-8 text-center text-sm text-red-300">{error}</p>
          ) : selectedReminders.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-500">برای این روز یادآوری ثبت نشده است.</p>
          ) : (
            <ul className="space-y-2">
              {selectedReminders.map((reminder) => (
                <li key={reminder.id} className="rounded-xl border border-neutral-800 bg-neutral-950/50 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-neutral-200">{reminder.title}</p>
                    <span className={`rounded-md px-2 py-1 text-[10px] ${
                      reminder.status === 'done' ? 'bg-emerald-400/10 text-emerald-300'
                        : reminder.status === 'cancelled' ? 'bg-neutral-800 text-neutral-500'
                          : reminder.priority === 'high' ? 'bg-rose-400/10 text-rose-300'
                            : 'bg-amber-400/10 text-amber-300'
                    }`}>
                      {reminder.status === 'done' ? 'انجام‌شده' : reminder.status === 'cancelled' ? 'لغوشده' : reminder.priority === 'high' ? 'فوری' : 'در انتظار'}
                    </span>
                  </div>
                  {(reminder.dueTime || reminder.projectNumber || reminder.description) && (
                    <p className="mt-2 text-xs text-neutral-500">
                      {[reminder.dueTime, reminder.projectNumber, reminder.description].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </CollapsibleSection>
  )
}
