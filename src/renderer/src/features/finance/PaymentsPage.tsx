import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BarChart3,
  CircleDollarSign,
  HandCoins,
  RefreshCw,
  Wallet,
  X
} from 'lucide-react'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import { MetricCard } from '@renderer/shared/ui/MetricCard'
import { formatToman } from '@renderer/shared/format'
import { JALALI_MONTH_NAMES } from '@renderer/shared/jalali'
import type { PaymentsAnalytics } from '@renderer/env'

export function PaymentsPage(): JSX.Element {
  const navigate = useNavigate()
  const [data, setData] = useState<PaymentsAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [monthsShown, setMonthsShown] = useState<6 | 12>(12)
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null)
  const [referrerFilterOpen, setReferrerFilterOpen] = useState(false)
  const [expandedReferrer, setExpandedReferrer] = useState<string | null>(null)
  const [refundsDialogOpen, setRefundsDialogOpen] = useState(false)

  const load = async (): Promise<void> => {
    setLoading(true)
    setError(null)
    const res = await window.api.getPaymentsAnalytics()
    setLoading(false)
    if (res.ok && res.data) setData(res.data)
    else setError(res.error?.message ?? 'خطا در دریافت گزارش پرداخت‌ها')
  }

  useEffect(() => {
    void load()
  }, [])

  useEffect(() => {
    if (!referrerFilterOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setReferrerFilterOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [referrerFilterOpen])

  useEffect(() => {
    if (!refundsDialogOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setRefundsDialogOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [refundsDialogOpen])

  const monthly = useMemo(
    () => data?.monthly.slice(-monthsShown) ?? [],
    [data, monthsShown]
  )
  const hoveredMonth = monthly.find((month) => month.month === hoveredMonthKey) ?? null
  const hoveredMonthLabel = hoveredMonth
    ? (() => {
        const [year, monthNumber] = hoveredMonth.month.split('-').map(Number)
        return `${JALALI_MONTH_NAMES[monthNumber - 1]} ${new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 }).format(year)}`
      })()
    : null
  const maxMonthlyAmount = Math.max(
    1,
    ...monthly.flatMap((month) => [month.received, month.refunded])
  )
  const maxPaymentMethod = Math.max(1, ...(data?.paymentMethods.map((method) => method.total) ?? [0]))

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-medium text-emerald-300">فضای کاری / مالی</p>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-50">پرداخت‌ها</h1>
          <p className="mt-1.5 text-sm text-neutral-400">
            دریافتی خالص پس از استرداد و دستمزد مهر، روند پرداخت‌ها و پروژه‌های دارای استرداد یا مطالبه.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          به‌روزرسانی
        </Button>
      </div>

      {loading && !data ? (
        <Card className="py-16 text-center text-sm text-neutral-400">در حال بارگذاری گزارش مالی...</Card>
      ) : error && !data ? (
        <Card className="py-12 text-center">
          <p role="alert" className="text-sm text-red-300">{error}</p>
          <Button variant="secondary" className="mt-4" onClick={() => void load()}>
            تلاش دوباره
          </Button>
        </Card>
      ) : data ? (
        <>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Card className="col-span-2 flex min-h-44 flex-col justify-between overflow-hidden border-sky-400/15 bg-[radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.12),transparent_58%),linear-gradient(180deg,rgba(17,24,39,0.78),rgba(10,12,18,0.86))] xl:row-span-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-neutral-300">دریافتی خالص</p>
                  <p className="mt-1 text-[11px] text-neutral-500">پس از کسر استرداد و پرداختی مهر</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300">
                  <Wallet size={19} />
                </span>
              </div>
              <div>
                <p className="break-words text-2xl font-bold tracking-tight text-sky-200 sm:text-3xl">
                  {formatToman(data.netReceived)}
                </p>
                <p className="mt-3 text-[11px] text-neutral-500">
                  دریافتی {formatToman(data.totalReceived)} − استرداد {formatToman(data.totalRefunded)} − مهر {formatToman(data.stamperFeesPaid)}
                </p>
              </div>
            </Card>
            <MetricCard label="مجموع دریافتی" value={formatToman(data.totalReceived)} detail="جمع پرداخت‌های ثبت‌شده" icon={CircleDollarSign} accentClassName="text-emerald-300" />
            <MetricCard label="مانده‌ی مطالبات" value={formatToman(data.projectBalance)} detail={`${data.outstandingProjects.length.toLocaleString('fa-IR')} پروژه دارای مانده`} icon={BarChart3} accentClassName="text-amber-300" />
            <button
              type="button"
              onClick={() => setRefundsDialogOpen(true)}
              aria-haspopup="dialog"
              className="rounded-2xl text-right transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60"
            >
              <MetricCard label="مجموع استرداد" value={formatToman(data.totalRefunded)} detail="برای دیدن پروژه‌های دارای استرداد کلیک کنید" icon={RefreshCw} accentClassName="text-rose-300" />
            </button>
            <MetricCard label="پرداختی مهر کسر سهمیه" value={formatToman(data.stamperFeesPaid)} detail="مجموع دستمزد مهرهای پرداخت‌شده" icon={CircleDollarSign} accentClassName="text-violet-300" />
          </div>

          <Card>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-neutral-100">خالص دریافتی به تفکیک سال شمسی</h2>
                <p className="mt-1 text-xs text-neutral-500">دریافتی پس از کسر استردادها و پرداختی دستمزد مهر در همان سال</p>
              </div>
              <CircleDollarSign size={17} className="text-emerald-300" />
            </div>
            {data.yearlyNetReceived.length === 0 ? (
              <p className="py-5 text-center text-sm text-neutral-500">برای این سال پرداخت، استرداد یا دستمزد مهر ثبت نشده است.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {data.yearlyNetReceived.map((year) => (
                  <div key={year.year} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                    <p className="text-xs font-medium text-neutral-400">{year.year.toLocaleString('fa-IR')}</p>
                    <p className="mt-1.5 break-words text-sm font-bold text-emerald-300">{formatToman(year.total)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-neutral-100">روند پرداخت ماهانه</h2>
                  <p className="mt-1 text-xs text-neutral-500">مبالغ ثبت‌شده بر اساس تاریخ پرداخت</p>
                </div>
                <div className="flex rounded-xl border border-neutral-800 bg-neutral-950/60 p-1">
                  {([6, 12] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setMonthsShown(count)}
                      className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${
                        monthsShown === count
                          ? 'bg-brand-500/15 text-brand-200'
                          : 'text-neutral-500 hover:text-neutral-200'
                      }`}
                    >
                      {count} ماه
                    </button>
                  ))}
                </div>
              </div>
              <div className="mb-3 flex items-center gap-4 text-[11px] text-neutral-400">
                <Legend color="bg-emerald-400" label="پرداخت" />
                <Legend color="bg-rose-400" label="استرداد" />
              </div>
              <div aria-live="polite" className="mb-3 min-h-9 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] text-neutral-400">
                {hoveredMonth && hoveredMonthLabel ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-semibold text-neutral-200">{hoveredMonthLabel}</span>
                    <span>پرداخت: <span className="text-emerald-300">{formatToman(hoveredMonth.received)}</span></span>
                    <span>استرداد: <span className="text-rose-300">{formatToman(hoveredMonth.refunded)}</span></span>
                    <span>خالص: <span className="text-sky-300">{formatToman(hoveredMonth.net)}</span></span>
                  </div>
                ) : (
                  <span>برای دیدن مبالغ، نشانگر را روی ستون یکی از ماه‌ها ببرید.</span>
                )}
              </div>
              {monthly.every((month) => month.received === 0 && month.refunded === 0) ? (
                <p className="flex h-52 items-center justify-center text-sm text-neutral-500">
                  در این بازه پرداخت یا استردادی ثبت نشده است.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <div className="flex h-56 min-w-[560px] items-end gap-2 border-b border-neutral-800 px-1 pb-2">
                    {monthly.map((month) => {
                      const [year, monthNumber] = month.month.split('-').map(Number)
                      const label = `${JALALI_MONTH_NAMES[monthNumber - 1]} ${new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 }).format(year % 100)}`
                      const receivedHeight =
                        month.received === 0 ? 0 : Math.max(3, (month.received / maxMonthlyAmount) * 100)
                      const refundedHeight =
                        month.refunded === 0 ? 0 : Math.max(3, (month.refunded / maxMonthlyAmount) * 100)
                      return (
                        <div
                          key={month.month}
                          onMouseEnter={() => setHoveredMonthKey(month.month)}
                          onMouseLeave={() => setHoveredMonthKey(null)}
                          className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                        >
                          <div className="flex h-[calc(100%-1.25rem)] w-full items-end justify-center gap-1">
                            <div
                              className="w-[min(34%,24px)] rounded-t-md bg-emerald-400/85 transition-[height] hover:bg-emerald-300"
                              style={{ height: `${receivedHeight}%` }}
                            />
                            <div
                              className="w-[min(34%,24px)] rounded-t-md bg-rose-400/75 transition-[height] hover:bg-rose-300"
                              style={{ height: `${refundedHeight}%` }}
                            />
                          </div>
                          <span className="whitespace-nowrap text-[9px] text-neutral-500">{label}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </Card>

            <Card>
              <div className="mb-5">
                <h2 className="text-sm font-bold text-neutral-100">روش‌های پرداخت</h2>
                <p className="mt-1 text-xs text-neutral-500">دریافتی خالص به تفکیک روش</p>
              </div>
              {data.paymentMethods.length === 0 ? (
                <p className="py-12 text-center text-sm text-neutral-500">پرداختی برای دسته‌بندی وجود ندارد.</p>
              ) : (
                <ul className="space-y-4">
                  {data.paymentMethods.map((method) => (
                    <li key={method.name}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                        <span className="truncate text-neutral-300">{method.name}</span>
                        <span className="flex-shrink-0 font-medium text-neutral-100">
                          {formatToman(method.total)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-600"
                          style={{ width: `${Math.max(2, (method.total / maxPaymentMethod) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800/80 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-neutral-100">پروژه‌های دارای مانده</h2>
                <p className="mt-1 text-xs text-neutral-500">بیشترین مطالبات باز</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setReferrerFilterOpen(true)}>
                  <HandCoins size={15} />
                  مانده به تفکیک ارجاع‌دهنده
                </Button>
                <span className="rounded-lg bg-amber-400/10 px-2 py-1 text-xs font-semibold text-amber-300">
                  {data.outstandingProjects.length.toLocaleString('fa-IR')}
                </span>
              </div>
            </div>
            {data.outstandingProjects.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-neutral-500">پروژه‌ی دارای مانده‌ای وجود ندارد.</p>
            ) : (
              <div className="overflow-x-auto px-3">
                <table className="w-full min-w-[520px] text-right text-sm">
                  <thead>
                    <tr className="border-b border-neutral-800/80 text-[11px] text-neutral-500">
                      <th className="px-3 py-3 font-medium">شماره پرونده</th>
                      <th className="px-3 py-3 font-medium">پروژه / مالک</th>
                      <th className="px-3 py-3 font-medium">مانده</th>
                      <th className="w-8 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.outstandingProjects.map((project) => (
                      <tr
                        key={project.projectId}
                        className="group border-b border-neutral-800/50 last:border-0 hover:bg-neutral-800/40"
                      >
                        <td className="px-3 py-3.5 font-medium">
                          <button type="button" onClick={() => navigate(`/projects/${project.projectId}`)} className="text-emerald-300 hover:text-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70">
                            {project.projectNumber}
                          </button>
                        </td>
                        <td className="px-3 py-3.5 text-neutral-200">
                          {project.projectName || project.ownerName}
                        </td>
                        <td className="px-3 py-3.5 font-semibold text-amber-300">
                          {formatToman(project.balance)}
                        </td>
                        <td className="py-3.5 text-neutral-600 group-hover:text-emerald-300">
                          <ArrowLeft size={14} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {referrerFilterOpen && (
            <div
              className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/55 px-3 py-[7vh] backdrop-blur-sm sm:px-6"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setReferrerFilterOpen(false)
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="referrer-balance-title"
                className="w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/90 shadow-2xl shadow-black/50 backdrop-blur-2xl"
              >
                <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-4 py-4 sm:px-6">
                  <div>
                    <h2 id="referrer-balance-title" className="text-base font-bold text-neutral-100">مانده‌ی مطالبات به تفکیک ارجاع‌دهنده</h2>
                    <p className="mt-1 text-xs text-neutral-400">فقط پروژه‌های دارای مانده نمایش داده می‌شوند؛ برای دیدن ریز پروژه‌ها نام ارجاع‌دهنده را انتخاب کنید.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReferrerFilterOpen(false)}
                    aria-label="بستن فیلتر ارجاع‌دهنده"
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-neutral-100"
                  >
                    <X size={16} />
                  </button>
                </header>
                <div className="max-h-[70vh] space-y-2 overflow-y-auto p-3 sm:p-5">
                  {data.outstandingByReferrer.length === 0 ? (
                    <p className="py-12 text-center text-sm text-neutral-400">مطالبه‌ی بازی برای هیچ پروژه‌ای ثبت نشده است.</p>
                  ) : (
                    data.outstandingByReferrer.map((referrer) => {
                      const expanded = expandedReferrer === referrer.referrerName
                      return (
                        <article key={referrer.referrerName} className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.025]">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            onClick={() => setExpandedReferrer(expanded ? null : referrer.referrerName)}
                            className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-right transition-colors hover:bg-white/[0.04]"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-neutral-100">{referrer.referrerName}</span>
                              <span className="mt-1 block text-[11px] text-neutral-500">{referrer.projectCount.toLocaleString('fa-IR')} پروژه دارای مانده</span>
                            </span>
                            <span className="text-sm font-bold text-amber-300">{formatToman(referrer.balance)}</span>
                          </button>
                          {expanded && (
                            <div className="border-t border-white/[0.07] px-3 py-2">
                              {referrer.projects.map((project) => (
                                <button
                                  key={project.projectId}
                                  type="button"
                                  onClick={() => navigate(`/projects/${project.projectId}`)}
                                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-right transition-colors hover:bg-white/[0.04]"
                                >
                                  <span className="min-w-0">
                                    <span className="block text-xs font-medium text-emerald-300">پرونده‌ی {project.projectNumber}</span>
                                    <span className="mt-0.5 block truncate text-[11px] text-neutral-400">{project.projectName || project.ownerName}</span>
                                  </span>
                                  <span className="flex-shrink-0 text-xs font-semibold text-amber-300">{formatToman(project.balance)}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </article>
                      )
                    })
                  )}
                </div>
                <footer className="border-t border-white/[0.08] px-4 py-2 text-left text-[10px] text-neutral-500 sm:px-6">
                  Esc بستن
                </footer>
              </section>
            </div>
          )}
          {refundsDialogOpen && (
            <div
              className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/55 px-3 py-[7vh] backdrop-blur-sm sm:px-6"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setRefundsDialogOpen(false)
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="refund-projects-title"
                className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/90 shadow-2xl shadow-black/50 backdrop-blur-2xl"
              >
                <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-4 py-4 sm:px-6">
                  <div>
                    <h2 id="refund-projects-title" className="text-sm font-bold text-neutral-100">پروژه‌های دارای استرداد</h2>
                    <p className="mt-1 text-xs text-neutral-400">جمع مبلغ و تعداد استردادهای ثبت‌شده برای هر پروژه</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRefundsDialogOpen(false)}
                    aria-label="بستن فهرست استردادها"
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-neutral-100"
                  >
                    <X size={16} />
                  </button>
                </header>
                <div className="max-h-[70vh] space-y-1 overflow-y-auto p-3 sm:p-4">
                  {data.refundsByProject.length === 0 ? (
                    <p className="py-10 text-center text-sm text-neutral-400">پروژه‌ای با استرداد ثبت‌شده وجود ندارد.</p>
                  ) : (
                    data.refundsByProject.map((project) => (
                      <button
                        key={project.projectId}
                        type="button"
                        onClick={() => {
                          setRefundsDialogOpen(false)
                          navigate(`/projects/${project.projectId}`)
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition-colors hover:bg-white/[0.04]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-rose-200">پرونده‌ی {project.projectNumber}</span>
                          <span className="mt-1 block truncate text-[10px] text-neutral-400">{project.projectName || project.ownerName} · {project.refundCount.toLocaleString('fa-IR')} استرداد</span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-rose-300">{formatToman(project.totalRefunded)}</span>
                      </button>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }): JSX.Element {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-sm ${color}`} />
      {label}
    </span>
  )
}
