import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import {
  daysInJalaliMonth,
  formatJalali,
  JALALI_MONTH_NAMES,
  todayAsIso,
  toGregorian,
  toJalali
} from '../jalali'
import { isIranianNonWorkingDate, useIranianHolidays } from '../useIranianHolidays'

interface JalaliDateInputProps {
  /** Dates are stored as Gregorian ISO strings for compatibility with the database. */
  value: string
  onChange: (isoDate: string) => void
  onBlur?: () => void
  id?: string
  'aria-label'?: string
}

const WEEKDAY_NAMES = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

function persianNumber(value: number): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)])
}

function getTodayJalali(): { jy: number; jm: number; jd: number } {
  const [gy, gm, gd] = todayAsIso().split('-').map(Number)
  return toJalali(gy, gm, gd)
}

function toIsoDate(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = toGregorian(jy, jm, jd)
  return `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`
}

export function JalaliDateInput({
  value,
  onChange,
  onBlur,
  id,
  'aria-label': ariaLabel
}: JalaliDateInputProps): JSX.Element {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const calendarRef = useRef<HTMLDivElement>(null)
  const today = getTodayJalali()
  const selected = value ? toJalali(...value.slice(0, 10).split('-').map(Number) as [number, number, number]) : null
  const [open, setOpen] = useState(false)
  const [visibleYear, setVisibleYear] = useState(selected?.jy ?? today.jy)
  const [visibleMonth, setVisibleMonth] = useState(selected?.jm ?? today.jm)
  const [position, setPosition] = useState({ top: 0, right: 12 })
  const dayCount = daysInJalaliMonth(visibleYear, visibleMonth)
  const monthStart = toGregorian(visibleYear, visibleMonth, 1)
  const monthEnd = toGregorian(visibleYear, visibleMonth, dayCount)
  const holidays = useIranianHolidays([...new Set([monthStart.gy, monthEnd.gy])])
  const firstWeekday = (new Date(Date.UTC(monthStart.gy, monthStart.gm - 1, monthStart.gd)).getUTCDay() + 1) % 7
  const calendarDays = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1)
  ]

  useEffect(() => {
    if (!open) return
    const updatePosition = (): void => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(320, window.innerWidth - 24)
      const right = Math.min(
        Math.max(12, window.innerWidth - rect.right),
        window.innerWidth - width - 12
      )
      const top = Math.min(rect.bottom + 8, Math.max(12, window.innerHeight - 360))
      setPosition({ top, right })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || calendarRef.current?.contains(target)) return
      setOpen(false)
      onBlur?.()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
        onBlur?.()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onBlur])

  useEffect(() => {
    if (!value) return
    const date = toJalali(...value.slice(0, 10).split('-').map(Number) as [number, number, number])
    setVisibleYear(date.jy)
    setVisibleMonth(date.jm)
  }, [value])

  const moveMonth = (amount: number): void => {
    const next = new Date(visibleYear, visibleMonth - 1 + amount, 1)
    setVisibleYear(next.getFullYear())
    setVisibleMonth(next.getMonth() + 1)
  }

  const selectDay = (day: number): void => {
    onChange(toIsoDate(visibleYear, visibleMonth, day))
    setOpen(false)
    onBlur?.()
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-11 w-full items-center justify-between gap-3 rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3.5 text-sm text-neutral-100 transition-colors hover:border-neutral-600 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/15"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <CalendarDays size={16} className="flex-shrink-0 text-neutral-500" />
          <span className={value ? 'text-neutral-100' : 'text-neutral-500'}>
            {value ? formatJalali(value) : 'انتخاب تاریخ شمسی'}
          </span>
        </span>
        <ChevronDown
          size={15}
          className={`flex-shrink-0 text-neutral-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {value && (
        <span className="mt-1 block text-[11px] text-neutral-500" dir="ltr">
          میلادی: {value.slice(0, 10)}
        </span>
      )}

      {open &&
        createPortal(
          <div
            ref={calendarRef}
            role="dialog"
            aria-label="انتخاب تاریخ شمسی"
            dir="rtl"
            style={{ top: position.top, right: position.right, width: 'min(320px, calc(100vw - 24px))' }}
            className="fixed z-[100] rounded-2xl border border-neutral-700 bg-neutral-900 p-4 shadow-2xl shadow-black/50"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="ماه قبل"
                onClick={() => moveMonth(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
              >
                <ChevronRight size={17} />
              </button>
              <div className="flex flex-1 items-center justify-center gap-2">
                <label className="relative">
                  <span className="sr-only">ماه شمسی</span>
                  <select
                    value={visibleMonth}
                    onChange={(event) => setVisibleMonth(Number(event.target.value))}
                    className="w-[104px] appearance-none rounded-lg border border-neutral-800 bg-neutral-950 py-1 pl-7 pr-2 text-center text-sm font-semibold text-neutral-100 focus:border-brand-400 focus:outline-none"
                  >
                    {JALALI_MONTH_NAMES.map((month, index) => (
                      <option key={month} value={index + 1}>{month}</option>
                    ))}
                  </select>
                  <ChevronDown
                    size={12}
                    className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-neutral-500"
                  />
                </label>
                <label className="relative">
                  <span className="sr-only">سال شمسی</span>
                  <select
                    value={visibleYear}
                    onChange={(event) => setVisibleYear(Number(event.target.value))}
                    className="w-[104px] appearance-none rounded-lg border border-neutral-800 bg-neutral-950 py-1 pl-7 pr-2 text-center text-xs text-neutral-300 focus:border-brand-400 focus:outline-none"
                  >
                    {Array.from({ length: 41 }, (_, index) => today.jy - 20 + index).map((year) => (
                      <option key={year} value={year}>
                        {persianNumber(year)}
                      </option>
                    ))}
                    {!Array.from({ length: 41 }, (_, index) => today.jy - 20 + index).includes(visibleYear) && (
                      <option value={visibleYear}>{persianNumber(visibleYear)}</option>
                    )}
                  </select>
                  <ChevronDown
                    size={12}
                    className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-neutral-500"
                  />
                </label>
              </div>
              <button
                type="button"
                aria-label="ماه بعد"
                onClick={() => moveMonth(1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
              >
                <ChevronLeft size={17} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_NAMES.map((weekday, index) => (
                <span key={`${weekday}-${index}`} className="py-1 text-[10px] font-medium text-neutral-500">
                  {weekday}
                </span>
              ))}
              {calendarDays.map((day, index) =>
                day === null ? (
                  <span key={`empty-${index}`} />
                ) : (
                  (() => {
                    const isoDate = toIsoDate(visibleYear, visibleMonth, day)
                    const isNonWorking = isIranianNonWorkingDate(isoDate, holidays.dates)
                    const isSelected =
                      selected?.jy === visibleYear &&
                      selected.jm === visibleMonth &&
                      selected.jd === day
                    const isToday = today.jy === visibleYear && today.jm === visibleMonth && today.jd === day
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`${persianNumber(day)}${isNonWorking ? '، روز تعطیل یا غیرکاری' : ''}`}
                        title={isNonWorking ? 'تعطیل رسمی یا روز غیرکاری' : undefined}
                        onClick={() => selectDay(day)}
                        className={`relative flex h-9 items-center justify-center rounded-lg text-xs transition-colors ${
                          isSelected
                            ? `bg-brand-500 font-semibold text-white ${isNonWorking ? 'ring-1 ring-rose-400' : ''}`
                            : isToday
                              ? `border border-brand-400/50 ${isNonWorking ? 'text-rose-300' : 'text-brand-300'}`
                              : isNonWorking
                                ? 'text-rose-300 hover:bg-rose-400/10 hover:text-rose-200'
                                : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                        }`}
                      >
                        {persianNumber(day)}
                        {isNonWorking && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-rose-400" />}
                      </button>
                    )
                  })()
                )
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-800 pt-2">
              <p role="status" className={`text-[9px] leading-4 ${
                holidays.status === 'error' ? 'text-amber-300' : 'text-neutral-500'
              }`}>
                {holidays.status === 'loading'
                  ? 'در حال بررسی تقویم آنلاین...'
                  : holidays.status === 'error'
                    ? 'اینترنت در دسترس نیست؛ داده‌ی ذخیره‌شده نمایش داده می‌شود.'
                    : 'تعطیلات رسمی و پنجشنبه/جمعه با قرمز مشخص شده‌اند.'}
              </p>
              <button
                type="button"
                disabled={holidays.refreshing || holidays.status === 'loading'}
                onClick={() => void holidays.refresh()}
                className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[9px] font-medium text-brand-200 transition-colors hover:bg-brand-300/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={11} className={holidays.refreshing ? 'animate-spin' : ''} />
                {holidays.refreshing || holidays.status === 'loading' ? 'در حال بررسی' : 'به‌روزرسانی'}
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-neutral-800 pt-3">
              {value ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange('')
                    setOpen(false)
                    onBlur?.()
                  }}
                  className="text-xs text-neutral-500 hover:text-red-300"
                >
                  پاک‌کردن
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  onChange(todayAsIso())
                  setVisibleYear(today.jy)
                  setVisibleMonth(today.jm)
                  setOpen(false)
                  onBlur?.()
                }}
                className="text-xs font-medium text-brand-300 hover:text-brand-200"
              >
                امروز
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
