import { useEffect, useMemo, useState } from 'react'
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import { Select } from '@renderer/shared/ui/Select'
import { Input } from '@renderer/shared/ui/Input'
import { JalaliDateInput } from '@renderer/shared/ui/JalaliDateInput'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { formatToman } from '@renderer/shared/format'
import type { OfficeExpenseRecord, PaymentReportRecord, ProjectFinancialReportRecord, ProjectRecord, SettingItem } from '@renderer/env'

type ReportKind = 'projects' | 'payments' | 'expenses'

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const codePoint = digit.charCodeAt(0)
    return String(codePoint >= 0x6f0 && codePoint <= 0x6f9 ? codePoint - 0x6f0 : codePoint - 0x660)
  })
}

export function ReportsPage(): JSX.Element {
  const [kind, setKind] = useState<ReportKind>('projects')
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [events, setEvents] = useState<PaymentReportRecord[]>([])
  const [expenses, setExpenses] = useState<OfficeExpenseRecord[]>([])
  const [statuses, setStatuses] = useState<SettingItem[]>([])
  const [financials, setFinancials] = useState<ProjectFinancialReportRecord[]>([])
  const [statusId, setStatusId] = useState('')
  const [city, setCity] = useState('')
  const [ownerSearch, setOwnerSearch] = useState('')
  const [minBalance, setMinBalance] = useState('')
  const [maxBalance, setMaxBalance] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const load = async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const [projectResponse, expenseResponse, statusResponse, paymentResponse, financialResponse] = await Promise.all([
        window.api.listProjects(),
        window.api.listOfficeExpenses(),
        window.api.listSettings('status'),
        window.api.listPaymentEventsForReport(),
        window.api.getProjectFinancialReport()
      ])
      if (!projectResponse.ok || !projectResponse.data) {
        throw new Error(projectResponse.error?.message ?? 'دریافت پروژه‌ها ناموفق بود.')
      }
      if (!expenseResponse.ok || !expenseResponse.data) {
        throw new Error(expenseResponse.error?.message ?? 'دریافت هزینه‌های دفتر ناموفق بود.')
      }
      if (!statusResponse.ok || !statusResponse.data) {
        throw new Error(statusResponse.error?.message ?? 'دریافت وضعیت‌های پروژه ناموفق بود.')
      }
      if (!paymentResponse.ok || !paymentResponse.data) {
        throw new Error(paymentResponse.error?.message ?? 'دریافت ریزپرداخت‌ها ناموفق بود.')
      }
      if (!financialResponse.ok || !financialResponse.data) {
        throw new Error(financialResponse.error?.message ?? 'دریافت خلاصه‌ی مالی پروژه‌ها ناموفق بود.')
      }
      setProjects(projectResponse.data)
      setExpenses(expenseResponse.data)
      setStatuses(statusResponse.data)
      setEvents(paymentResponse.data)
      setFinancials(financialResponse.data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بارگذاری گزارش ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const inDateRange = (date: string): boolean => {
    const isoDate = date.slice(0, 10)
    return (!fromDate || isoDate >= fromDate) && (!toDate || isoDate <= toDate)
  }

  const filteredProjects = useMemo(
    () =>
      projects.filter(
        (project) =>
          (!statusId || project.statusId === statusId) &&
          (!city || project.city === city) &&
          (!ownerSearch.trim() || project.ownerName.toLocaleLowerCase().includes(ownerSearch.trim().toLocaleLowerCase())) &&
          inDateRange(project.createdAt) &&
          (minBalance === '' || (financials.find((item) => item.projectId === project.id)?.balance ?? 0) >= Number(normalizeDigits(minBalance))) &&
          (maxBalance === '' || (financials.find((item) => item.projectId === project.id)?.balance ?? 0) <= Number(normalizeDigits(maxBalance)))
      ),
    [projects, financials, statusId, city, ownerSearch, minBalance, maxBalance, fromDate, toDate]
  )
  const filteredPayments = useMemo(
    () => events.filter((event) => inDateRange(event.eventDate)),
    [events, fromDate, toDate]
  )
  const filteredExpenses = useMemo(
    () => expenses.filter((expense) => inDateRange(expense.expenseDate)),
    [expenses, fromDate, toDate]
  )

  const rows = useMemo((): string[][] => {
    if (kind === 'projects') {
      return [
        ['شماره پرونده', 'نام پروژه', 'مالک', 'وضعیت', 'شهر', 'متراژ', 'مبلغ قرارداد (تومان)', 'دریافتی (تومان)', 'مانده (تومان)', 'تاریخ ثبت'],
        ...filteredProjects.map((project) => [
          project.projectNumber,
          project.projectName ?? '',
          project.ownerName,
          statuses.find((status) => status.id === project.statusId)?.name ?? '',
          project.city ?? '',
          project.initialArea == null ? '' : String(project.initialArea),
          String(financials.find((item) => item.projectId === project.id)?.contractAmount ?? 0),
          String(financials.find((item) => item.projectId === project.id)?.totalReceived ?? 0),
          String(financials.find((item) => item.projectId === project.id)?.balance ?? 0),
          project.createdAt.slice(0, 10)
        ])
      ]
    }
    if (kind === 'payments') {
      return [
        ['شماره پرونده', 'نام پروژه', 'مالک', 'نوع', 'مبلغ (تومان)', 'تاریخ'],
        ...filteredPayments.map((event) => [
          event.projectNumber,
          event.projectName ?? '',
          event.ownerName,
          event.eventType === 'payment' ? 'پرداخت' : 'استرداد',
          String(event.amount),
          event.eventDate.slice(0, 10)
        ])
      ]
    }
    return [
      ['دسته', 'مبلغ (تومان)', 'تاریخ', 'توضیحات'],
      ...filteredExpenses.map((expense) => [
        expense.category,
        String(expense.amount),
        expense.expenseDate.slice(0, 10),
        expense.description ?? ''
      ])
    ]
  }, [kind, filteredProjects, filteredPayments, filteredExpenses, statuses, financials])

  const rowCount = Math.max(0, rows.length - 1)
  const totalAmount =
    kind === 'payments'
      ? filteredPayments.reduce(
          (sum, event) => sum + (event.eventType === 'payment' ? event.amount : -event.amount),
          0
        )
      : kind === 'expenses'
        ? filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0)
        : null
  const balanceRangeInvalid =
    (minBalance !== '' && !Number.isSafeInteger(Number(normalizeDigits(minBalance)))) ||
    (maxBalance !== '' && !Number.isSafeInteger(Number(normalizeDigits(maxBalance)))) ||
    (minBalance !== '' && maxBalance !== '' && Number(normalizeDigits(minBalance)) > Number(normalizeDigits(maxBalance)))

  const exportCsv = (): void => {
    setExportError(null)
    try {
      const csv = `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}`
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `${kind}-report-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'ساخت خروجی CSV ناموفق بود.')
    }
  }

  return (
    <div className="report-preview mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-medium text-emerald-300">فضای کاری / تحلیل داده</p>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-50">گزارش‌ها و خروجی‌ها</h1>
          <p className="mt-1.5 text-sm text-neutral-400">گزارش پروژه‌ها، پرداخت‌ها و هزینه‌های دفتر را فیلتر و به CSV تبدیل کنید.</p>
        </div>
        <Button variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          به‌روزرسانی
        </Button>
      </div>

      <Card className="space-y-4">
        <div className={`grid gap-3 sm:grid-cols-2 ${kind === 'projects' ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
          <div>
            <label htmlFor="report-kind" className="mb-1 block text-xs text-neutral-400">نوع گزارش</label>
            <Select id="report-kind" value={kind} onChange={(event) => setKind(event.target.value as ReportKind)}>
              <option value="projects">فهرست پروژه‌ها</option>
              <option value="payments">پرداخت‌ها و استردادها</option>
              <option value="expenses">هزینه‌های دفتر</option>
            </Select>
          </div>
          {kind === 'projects' && (
            <>
              <div>
                <label htmlFor="report-status" className="mb-1 block text-xs text-neutral-400">وضعیت پروژه</label>
                <Select id="report-status" value={statusId} onChange={(event) => setStatusId(event.target.value)}>
                  <option value="">همه‌ی وضعیت‌ها</option>
                  {statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}
                </Select>
              </div>
              <div>
                <label htmlFor="report-city" className="mb-1 block text-xs text-neutral-400">شهر</label>
                <Select id="report-city" value={city} onChange={(event) => setCity(event.target.value)}>
                  <option value="">همه‌ی شهرها</option>
                  {[...new Set(projects.map((project) => project.city).filter((value): value is string => Boolean(value)))].sort().map((value) => <option key={value} value={value}>{value}</option>)}
                </Select>
              </div>
              <div>
                <label htmlFor="report-owner" className="mb-1 block text-xs text-neutral-400">نام مالک</label>
                <Input id="report-owner" value={ownerSearch} onChange={(event) => setOwnerSearch(event.target.value)} placeholder="جستجوی نام مالک" />
              </div>
              <div>
                <label htmlFor="report-min-balance" className="mb-1 block text-xs text-neutral-400">حداقل مانده (تومان)</label>
                <Input id="report-min-balance" inputMode="numeric" value={minBalance} onChange={(event) => setMinBalance(event.target.value.replace(/[^\d۰-۹٠-٩]/g, ''))} />
              </div>
              <div>
                <label htmlFor="report-max-balance" className="mb-1 block text-xs text-neutral-400">حداکثر مانده (تومان)</label>
                <Input id="report-max-balance" inputMode="numeric" value={maxBalance} onChange={(event) => setMaxBalance(event.target.value.replace(/[^\d۰-۹٠-٩]/g, ''))} />
              </div>
            </>
          )}
          <div>
            <label className="mb-1 block text-xs text-neutral-400">از تاریخ شمسی</label>
            <JalaliDateInput value={fromDate} onChange={setFromDate} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-400">تا تاریخ شمسی</label>
            <JalaliDateInput value={toDate} onChange={setToDate} />
          </div>
        </div>
        {fromDate && toDate && fromDate > toDate && (
          <p role="alert" className="text-xs text-amber-300">تاریخ شروع باید پیش از تاریخ پایان باشد.</p>
        )}
        {kind === 'projects' && balanceRangeInvalid && (
          <p role="alert" className="text-xs text-amber-300">بازه‌ی مانده معتبر نیست؛ حداقل و حداکثر را بررسی کنید.</p>
        )}
        {exportError && <p role="alert" className="text-xs text-red-300">{exportError}</p>}
      </Card>

      {error ? (
        <Card className="py-10 text-center">
          <p role="alert" className="text-sm text-red-300">{error}</p>
          <Button variant="secondary" className="mt-4" onClick={() => void load()}>تلاش دوباره</Button>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="border-brand-300/10 bg-[radial-gradient(ellipse_at_top_right,rgba(106,143,240,0.1),transparent_62%),linear-gradient(180deg,rgba(20,27,40,0.76),rgba(10,13,20,0.82))]">
              <p className="text-xs text-neutral-500">تعداد ردیف‌های گزارش</p>
              <p className="mt-1 text-xl font-bold text-neutral-100">{(loading ? 0 : rowCount).toLocaleString('fa-IR')}</p>
            </Card>
            <Card>
              <p className="text-xs text-neutral-500">{kind === 'payments' ? 'خالص پرداخت‌ها' : kind === 'expenses' ? 'جمع هزینه‌ها' : 'بازه‌ی گزارش'}</p>
              <p className="mt-1 text-xl font-bold text-emerald-300">
                {totalAmount === null ? (fromDate || toDate ? 'فیلترشده بر اساس تاریخ ثبت' : 'همه‌ی تاریخ‌ها') : formatToman(totalAmount)}
              </p>
            </Card>
          </div>

          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-neutral-100">پیش‌نمایش گزارش</h2>
                <p className="mt-1 text-xs text-neutral-500">فایل خروجی دقیقاً از همین فهرست فیلترشده ساخته می‌شود.</p>
              </div>
              <Button onClick={exportCsv} disabled={loading || rowCount === 0 || balanceRangeInvalid || Boolean(fromDate && toDate && fromDate > toDate)}>
                <Download size={15} />
                Excel / CSV
              </Button>
              <Button variant="secondary" onClick={() => window.print()} disabled={loading || rowCount === 0 || balanceRangeInvalid || Boolean(fromDate && toDate && fromDate > toDate)} className="print-hide">
                <FileSpreadsheet size={15} />
                چاپ / PDF
              </Button>
            </div>
            {loading ? (
              <p className="py-12 text-center text-sm text-neutral-500">در حال آماده‌سازی گزارش...</p>
            ) : rowCount === 0 ? (
              <p className="py-12 text-center text-sm text-neutral-500">با این فیلترها ردیفی پیدا نشد.</p>
            ) : (
              <div className="max-h-[65vh] overflow-auto">
                <table className="w-full min-w-[650px] text-right text-sm">
                  <thead className="bg-neutral-950/50">
                    <tr className="border-b border-neutral-800 text-xs text-neutral-500">
                      {rows[0].map((header) => <th key={header} className="px-4 py-3 font-medium">{header}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(1).map((row, index) => (
                      <tr key={`${index}-${row[0]}`} className="border-b border-neutral-800/50 last:border-0">
                        {row.map((value, columnIndex) => (
                          <td key={columnIndex} className="px-4 py-3 text-neutral-300">
                            {((kind === 'projects' && columnIndex === 9) || (kind === 'payments' && columnIndex === 5) || (kind === 'expenses' && columnIndex === 2)) && value
                              ? <DualDate date={value} />
                              : ((kind === 'projects' && [6, 7, 8].includes(columnIndex)) || (kind === 'payments' && columnIndex === 4) || (kind === 'expenses' && columnIndex === 1))
                                ? formatToman(Number(value))
                                : value || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rowCount > 100 && <p className="px-4 py-3 text-xs text-neutral-500">۱۰۰ ردیف اول نمایش داده شده؛ خروجی CSV همه‌ی {rowCount.toLocaleString('fa-IR')} ردیف را دربرمی‌گیرد.</p>}
              </div>
            )}
          </Card>
          <div className="print-hide flex items-center gap-2 text-xs text-neutral-500">
            <FileSpreadsheet size={14} />
            برای باز کردن خروجی در صفحه‌گسترده، فایل CSV را با Excel یا نرم‌افزار مشابه باز کنید.
          </div>
        </>
      )}
    </div>
  )
}

function escapeCsvCell(value: string): string {
  const safeValue = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replace(/"/g, '""')}"`
}
