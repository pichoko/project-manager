import { useEffect, useState } from 'react'

interface IranianHolidayCalendarState {
  dates: Set<string>
  status: 'ready' | 'loading' | 'error'
}

interface IranianHolidayCalendarResult extends IranianHolidayCalendarState {
  refreshing: boolean
  refresh: () => Promise<void>
}

export function useIranianHolidays(years: number[]): IranianHolidayCalendarResult {
  const yearsKey = [...new Set(years)].sort((left, right) => left - right).join(',')
  const [calendar, setCalendar] = useState<IranianHolidayCalendarState>({
    dates: new Set(),
    status: 'loading'
  })
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!yearsKey) {
      setCalendar((current) => ({ ...current, dates: new Set(), status: 'ready' }))
      return
    }

    let active = true
    const requestedYears = yearsKey.split(',').map(Number)
    const load = async (): Promise<void> => {
      try {
        const result = await window.api.getIranianHolidayCalendar(requestedYears)
        if (!active) return
        if (result.ok && result.data) {
          setCalendar({ dates: new Set(result.data.dates), status: result.data.status })
        } else {
          setCalendar((current) => ({ ...current, status: 'error' }))
        }
      } catch {
        if (active) setCalendar((current) => ({ ...current, status: 'error' }))
      }
    }
    const unsubscribe = window.api.onIranianHolidayCalendarUpdated(() => void load())
    void load()
    return () => {
      active = false
      unsubscribe()
    }
  }, [yearsKey])

  const refresh = async (): Promise<void> => {
    if (!yearsKey || refreshing) return
    const requestedYears = yearsKey.split(',').map(Number)
    setRefreshing(true)
    setCalendar((current) => ({ ...current, status: 'loading' }))
    try {
      const result = await window.api.refreshIranianHolidayCalendar(requestedYears)
      if (result.ok && result.data) {
        const { dates, status } = result.data
        setCalendar((current) => ({
          ...current,
          dates: new Set(dates),
          status
        }))
      } else {
        setCalendar((current) => ({ ...current, status: 'error' }))
      }
    } catch {
      setCalendar((current) => ({ ...current, status: 'error' }))
    } finally {
      setRefreshing(false)
    }
  }

  const result: IranianHolidayCalendarResult = { ...calendar, refreshing, refresh }
  return result
}

export function isIranianNonWorkingDate(date: string, officialHolidays: ReadonlySet<string>): boolean {
  if (officialHolidays.has(date)) return true
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return weekday === 4 || weekday === 5
}
