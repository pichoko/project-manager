import { get } from 'https'
import type { IncomingMessage } from 'http'
import { between, eq } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { iranianHolidayCalendar, iranianHolidayCalendarYears } from '../database/schema'

const HOLIDAY_API_BASE = 'https://holidayapi.ir/gregorian'
const CACHE_MAX_AGE_DAYS = 365
const REQUEST_TIMEOUT_MS = 8_000
const REQUEST_CONCURRENCY = 5

export type HolidayCalendarStatus = 'ready' | 'loading' | 'error'

const activeSyncs = new Map<number, Promise<void>>()
const failedSyncs = new Map<number, Error>()
const retryAfter = new Map<number, number>()
const completeYearCache = new Map<number, boolean>()
const fetchedYearAtCache = new Map<number, number | null>()
const requestQueue: Array<() => void> = []
let activeRequests = 0
let updateNotifier: (() => void) | null = null

function formatIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function getYearDates(year: number): string[] {
  const dates: string[] = []
  for (
    let timestamp = Date.UTC(year, 0, 1);
    timestamp < Date.UTC(year + 1, 0, 1);
    timestamp += 24 * 60 * 60 * 1000
  ) {
    dates.push(formatIsoDate(new Date(timestamp)))
  }
  return dates
}

function parseHolidayResponse(body: string): boolean {
  let value: unknown
  try {
    value = JSON.parse(body)
  } catch {
    throw new Error('پاسخ تقویم تعطیلات قابل‌خواندن نیست.')
  }
  if (typeof value !== 'object' || value === null || !('is_holiday' in value)) {
    throw new Error('ساختار پاسخ تقویم تعطیلات معتبر نیست.')
  }
  const isHoliday = (value as { is_holiday: unknown }).is_holiday
  if (typeof isHoliday !== 'boolean') {
    throw new Error('وضعیت تعطیلی در پاسخ تقویم معتبر نیست.')
  }
  return isHoliday
}

function fetchHoliday(date: string): Promise<boolean> {
  const [year, month, day] = date.split('-')
  const url = `${HOLIDAY_API_BASE}/${year}/${month}/${day}`
  return new Promise((resolve, reject) => {
    const request = get(url, { headers: { Accept: 'application/json' } }, (response: IncomingMessage) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (chunk: string) => {
        body += chunk
      })
      response.on('end', () => {
        if (response.statusCode !== 200) {
          reject(new Error(`دریافت تقویم تعطیلات با کد ${response.statusCode ?? 'نامشخص'} ناموفق بود.`))
          return
        }
        try {
          resolve(parseHolidayResponse(body))
        } catch (error) {
          reject(error)
        }
      })
    })
    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error('مهلت اتصال به منبع تقویم تعطیلات به پایان رسید.'))
    })
    request.on('error', reject)
  })
}

async function fetchHolidayWithLimit(date: string): Promise<boolean> {
  if (activeRequests >= REQUEST_CONCURRENCY) {
    await new Promise<void>((resolve) => requestQueue.push(resolve))
  } else {
    activeRequests += 1
  }
  try {
    return await fetchHoliday(date)
  } finally {
    const nextRequest = requestQueue.shift()
    if (nextRequest) nextRequest()
    else activeRequests -= 1
  }
}

function hasFreshCompleteYear(year: number): boolean {
  if (!hasCompleteYear(year)) return false
  let fetchedAt = fetchedYearAtCache.get(year)
  if (fetchedAt === undefined) {
    const metadata = getDatabase()
      .select()
      .from(iranianHolidayCalendarYears)
      .where(eq(iranianHolidayCalendarYears.year, year))
      .get()
    fetchedAt = metadata ? Date.parse(metadata.fetchedAt) : null
    fetchedYearAtCache.set(year, fetchedAt)
  }
  return fetchedAt !== null && Date.now() - fetchedAt < CACHE_MAX_AGE_DAYS * 86400000
}

function hasCompleteYear(year: number): boolean {
  const cachedResult = completeYearCache.get(year)
  if (cachedResult !== undefined) return cachedResult
  const dates = getYearDates(year)
  const count = getDatabase()
    .select({ date: iranianHolidayCalendar.date })
    .from(iranianHolidayCalendar)
    .where(between(iranianHolidayCalendar.date, dates[0], dates[dates.length - 1]))
    .all().length
  const complete = count === dates.length
  completeYearCache.set(year, complete)
  return complete
}

async function syncYear(year: number, force: boolean): Promise<boolean> {
  if (!force && hasFreshCompleteYear(year)) return false

  const db = getDatabase()
  const dates = getYearDates(year)
  const cachedDates = new Set(
    db
      .select({ date: iranianHolidayCalendar.date })
      .from(iranianHolidayCalendar)
      .where(between(iranianHolidayCalendar.date, dates[0], dates[dates.length - 1]))
      .all()
      .map((row) => row.date)
  )
  const refreshWholeYear = force || cachedDates.size === dates.length
  const datesToFetch = refreshWholeYear ? dates : dates.filter((date) => !cachedDates.has(date))
  let nextIndex = 0
  let firstError: Error | null = null

  const worker = async (): Promise<void> => {
    while (!firstError) {
      const index = nextIndex
      nextIndex += 1
      const date = datesToFetch[index]
      if (!date) return
      try {
        const isHoliday = await fetchHolidayWithLimit(date)
        const fetchedAt = new Date().toISOString()
        db.insert(iranianHolidayCalendar)
          .values({ date, isHoliday, fetchedAt })
          .onConflictDoUpdate({
            target: iranianHolidayCalendar.date,
            set: { isHoliday, fetchedAt }
          })
          .run()
      } catch (cause) {
        firstError = cause instanceof Error ? cause : new Error(String(cause))
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(REQUEST_CONCURRENCY, datesToFetch.length) }, () => worker())
  )
  if (firstError) throw firstError

  db.insert(iranianHolidayCalendarYears)
    .values({ year, fetchedAt: new Date().toISOString() })
    .onConflictDoUpdate({
      target: iranianHolidayCalendarYears.year,
      set: { fetchedAt: new Date().toISOString() }
    })
    .run()
  completeYearCache.set(year, true)
  fetchedYearAtCache.set(year, Date.now())
  return true
}

export function setHolidayCalendarUpdateNotifier(notifier: () => void): void {
  updateNotifier = notifier
}

export function startIranianHolidayCalendarSync(years: number[], force = false): void {
  for (const year of new Set(years)) {
    if (!Number.isInteger(year) || year < 1900 || year > 2200) continue
    if (force) {
      retryAfter.delete(year)
      failedSyncs.delete(year)
    }
    if (activeSyncs.has(year)) continue
    if ((retryAfter.get(year) ?? 0) > Date.now()) continue
    if (!force && hasFreshCompleteYear(year)) continue
    let shouldNotify = false
    const sync = syncYear(year, force)
      .then((updated) => {
        failedSyncs.delete(year)
        retryAfter.delete(year)
        shouldNotify = updated
      })
      .catch((cause: unknown) => {
        const error = cause instanceof Error ? cause : new Error(String(cause))
        failedSyncs.set(year, error)
        retryAfter.set(year, Date.now() + 15 * 60 * 1000)
        console.error(`Unable to update Iranian holiday calendar for ${year}:`, error)
        shouldNotify = true
      })
      .finally(() => {
        activeSyncs.delete(year)
        if (shouldNotify) updateNotifier?.()
      })
    activeSyncs.set(year, sync)
  }
}

export function getHolidayCalendarStatus(years: number[]): HolidayCalendarStatus {
  if (years.some((year) => activeSyncs.has(year))) return 'loading'
  if (years.some((year) => failedSyncs.has(year))) return 'error'
  if (years.every(hasFreshCompleteYear)) return 'ready'
  if (years.every(hasCompleteYear)) return 'ready'
  return 'loading'
}

export function getCachedHolidayCalendar(years: number[]): Map<string, boolean> {
  if (years.length === 0) return new Map()
  const firstYear = Math.min(...years)
  const lastYear = Math.max(...years)
  const rows = getDatabase()
    .select({
      date: iranianHolidayCalendar.date,
      isHoliday: iranianHolidayCalendar.isHoliday
    })
    .from(iranianHolidayCalendar)
    .where(between(
      iranianHolidayCalendar.date,
      `${firstYear}-01-01`,
      `${lastYear}-12-31`
    ))
    .all()
  return new Map(rows.map((row) => [row.date, row.isHoliday]))
}

export function isHolidayCalendarYearComplete(year: number): boolean {
  return hasCompleteYear(year)
}

export function getIranianHolidayCalendar(years: number[]): {
  dates: string[]
  status: HolidayCalendarStatus
} {
  startIranianHolidayCalendarSync(years)
  const cachedHolidays = getCachedHolidayCalendar(years)
  return {
    dates: [...cachedHolidays].filter(([, isHoliday]) => isHoliday).map(([date]) => date),
    status: getHolidayCalendarStatus(years)
  }
}

export function refreshIranianHolidayCalendar(years: number[]): {
  dates: string[]
  status: HolidayCalendarStatus
} {
  startIranianHolidayCalendarSync(years, true)
  const cachedHolidays = getCachedHolidayCalendar(years)
  return {
    dates: [...cachedHolidays].filter(([, isHoliday]) => isHoliday).map(([date]) => date),
    status: getHolidayCalendarStatus(years)
  }
}
