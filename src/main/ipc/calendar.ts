import { ipcMain } from 'electron'
import {
  getIranianHolidayCalendar,
  refreshIranianHolidayCalendar
} from '../services/iranianHolidayCalendarService'

function isValidYearsInput(years: unknown): years is number[] {
  return (
    Array.isArray(years) &&
    years.length > 0 &&
    years.every((year) => Number.isInteger(year) && year >= 1900 && year <= 2200)
  )
}

type CalendarResult =
  | { ok: true; data: ReturnType<typeof getIranianHolidayCalendar> }
  | { ok: false; error: { code: string; message: string } }

export function registerCalendarIpc(): void {
  const getCalendar = (years: unknown, refresh: boolean): CalendarResult => {
    try {
      if (!isValidYearsInput(years)) {
        return {
          ok: false,
          error: { code: 'VALIDATION', message: 'سال تقویم معتبر نیست.' }
        }
      }
      return {
        ok: true,
        data: refresh
          ? refreshIranianHolidayCalendar(years)
          : getIranianHolidayCalendar(years)
      }
    } catch (error) {
      console.error(error)
      return {
        ok: false,
        error: {
          code: 'HOLIDAY_CALENDAR_ERROR',
          message: error instanceof Error ? error.message : 'دریافت تقویم تعطیلات ناموفق بود.'
        }
      }
    }
  }

  ipcMain.handle('calendar:getIranianHolidays', (_event, years: unknown) => {
    return getCalendar(years, false)
  })

  ipcMain.handle('calendar:refreshIranianHolidays', (_event, years: unknown) => {
    return getCalendar(years, true)
  })
}
