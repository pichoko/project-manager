import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'
import { Select } from '@renderer/shared/ui/Select'
import { AmountInput } from '@renderer/shared/ui/AmountInput'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { JalaliDateInput } from '@renderer/shared/ui/JalaliDateInput'
import { formatToman } from '@renderer/shared/format'
import { todayAsIso } from '@renderer/shared/jalali'
import { ProfessionalFeesSection } from './ProfessionalFeesSection'
import { CircleDollarSign, Clock3, Plus } from 'lucide-react'
import type {
  FinancialEventRecord,
  FinancialSummary,
  ProjectRecord,
  SettingItem,
  TariffCalculationBasis,
  TariffVersionRecord
} from '@renderer/env'

const EVENT_TYPE_LABELS: Record<string, string> = {
  estimate: 'برآورد قیمتی',
  discount: 'تخفیف',
  payment: 'پرداخت',
  refund: 'استرداد'
}
const LAST_PAYMENT_METHOD_KEY = 'manageOS.last-payment-method'
const FINANCIAL_VIEWS = [
  { id: 'entry', title: 'ثبت رویداد', icon: Plus },
  { id: 'fees', title: 'دستمزد مهر', icon: CircleDollarSign },
  { id: 'history', title: 'تاریخچه', icon: Clock3 }
] as const
type FinancialView = (typeof FINANCIAL_VIEWS)[number]['id']

const eventSchema = z
  .object({
    eventType: z.enum(['estimate', 'discount', 'payment', 'refund']),
    discountMode: z.enum(['fixed', 'percent']).default('fixed'),
    amount: z.string().optional(),
    percent: z.string().optional(),
    eventDate: z.string().min(1, 'تاریخ الزامی است'),
    paymentMethodId: z.string().optional(),
    description: z.string().optional()
  })
  .superRefine((data, ctx) => {
    const isPercentDiscount = data.eventType === 'discount' && data.discountMode === 'percent'
    if (isPercentDiscount) {
      const p = Number(data.percent)
      if (!data.percent || p <= 0 || p > 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['percent'],
          message: 'درصد باید بیشتر از صفر و حداکثر ۱۰۰ باشد'
        })
      }
    } else {
      const a = Number(data.amount)
      if (!data.amount || a <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'مبلغ الزامی است' })
      }
    }
  })

type EventFormValues = z.infer<typeof eventSchema>

export function FinancialTab({
  project,
  onSummaryChange
}: {
  project: ProjectRecord
  onSummaryChange?: (summary: FinancialSummary) => void
}): JSX.Element {
  const projectId = project.id
  const [events, setEvents] = useState<FinancialEventRecord[]>([])
  const [summary, setSummary] = useState<FinancialSummary | null>(null)
  const [paymentMethods, setPaymentMethods] = useState<SettingItem[]>([])
  const [tariffVersions, setTariffVersions] = useState<TariffVersionRecord[]>([])
  const [selectedTariffVersionId, setSelectedTariffVersionId] = useState<string>('')
  const [serverError, setServerError] = useState<string | null>(null)
  const [tariffNote, setTariffNote] = useState<string | null>(null)
  const [tariffError, setTariffError] = useState<string | null>(null)
  const [tariffBasis, setTariffBasis] = useState<TariffCalculationBasis>(project.tariffCalculationBasis ?? 'both')
  const [showTariffBasisOptions, setShowTariffBasisOptions] = useState(false)
  const [calculatingBasis, setCalculatingBasis] = useState<TariffCalculationBasis | null>(null)
  const [calculating, setCalculating] = useState(false)
  const [activeFinanceView, setActiveFinanceView] = useState<FinancialView>('entry')
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [pendingDuplicate, setPendingDuplicate] = useState<{
    values: EventFormValues
    replaceEventId: string
    eventType: 'estimate' | 'discount' | 'payment'
    count: number
  } | null>(null)
  const [savingEvent, setSavingEvent] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: { eventType: 'payment', discountMode: 'fixed', eventDate: todayAsIso() }
  })

  const eventType = watch('eventType')
  const discountMode = watch('discountMode')
  const isPercentDiscount = eventType === 'discount' && discountMode === 'percent'

  const load = (): void => {
    window.api.listFinancialEvents(projectId).then((res) => {
      if (res.ok && res.data) setEvents(res.data)
    })
    window.api.getFinancialSummary(projectId).then((res) => {
      if (res.ok && res.data) {
        setSummary(res.data)
        onSummaryChange?.(res.data)
      } else {
        setServerError(res.error?.message ?? 'به‌روزرسانی خلاصه‌ی مالی ناموفق بود.')
      }
    })
  }

  useEffect(() => {
    setTariffBasis(project.tariffCalculationBasis ?? 'both')
    setShowTariffBasisOptions(false)
    load()
    window.api.listSettings('paymentMethod').then((res) => {
      if (res.ok && res.data) {
        setPaymentMethods(res.data)
        const savedMethodId = localStorage.getItem(LAST_PAYMENT_METHOD_KEY)
        if (savedMethodId && res.data.some((method) => method.id === savedMethodId)) {
          setValue('paymentMethodId', savedMethodId)
        }
      }
    })
    window.api.listTariffVersions().then((res) => {
      if (res.ok && res.data) {
        setTariffVersions(res.data)
        const active = res.data.find((v) => v.isActive) ?? res.data[0]
        const savedVersionId = localStorage.getItem('manageOS.last-tariff-version')
        const selected = res.data.find((version) => version.id === savedVersionId) ?? active
        if (selected) setSelectedTariffVersionId(selected.id)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  useEffect(() => {
    const openQuickPayment = (): void => {
      setActiveFinanceView('entry')
      setValue('eventType', 'payment')
      window.setTimeout(() => document.getElementById('financial-event-amount')?.focus(), 100)
    }
    window.addEventListener('manageos:quick-payment', openQuickPayment)
    return () => window.removeEventListener('manageos:quick-payment', openQuickPayment)
  }, [setValue])

  const calculateEstimateByTariff = async (
    basis: TariffCalculationBasis,
    saveBasis = false
  ): Promise<void> => {
    setTariffError(null)
    setTariffNote(null)
    setShowTariffBasisOptions(false)

    if (
      project.initialArea == null ||
      project.initialArea <= 0 ||
      (basis !== 'area' && (project.floorCount == null || project.floorCount <= 0))
    ) {
      setTariffError(
        basis === 'area'
          ? 'برای محاسبه بر مبنای متراژ، ابتدا متراژ معتبر را در تب کلیات ثبت کنید.'
          : 'برای این مبنا، ابتدا تعداد سقف و متراژ معتبر را در تب کلیات ثبت کنید.'
      )
      return
    }
    if (!selectedTariffVersionId) {
      setTariffError('هیچ نسخه‌ی تعرفه‌ای در تنظیمات ثبت نشده است.')
      return
    }

    setCalculating(true)
    setCalculatingBasis(basis)
    try {
      if (saveBasis) {
        const updateResponse = await window.api.updateProject(projectId, { tariffCalculationBasis: basis })
        if (!updateResponse.ok) {
          setTariffError(updateResponse.error?.message ?? 'ذخیره‌ی مبنای محاسبه برای این پروژه ناموفق بود.')
          return
        }
        setTariffBasis(basis)
      }

      const response = await window.api.calculateTariff({
        discipline: 'civil',
        floorCount: project.floorCount ?? undefined,
        area: project.initialArea,
        tariffVersionId: selectedTariffVersionId,
        basis
      })

      if (!response.ok || !response.data) {
        setTariffError(response.error?.message ?? 'خطا در محاسبه‌ی تعرفه')
        setShowTariffBasisOptions(response.error?.code === 'NO_TARIFF_RULE')
        return
      }

      setValue('amount', String(response.data.amount))
      setValue('description', response.data.ruleDescription)
      setTariffNote(`${response.data.ruleDescription} = ${formatToman(response.data.amount)}`)
      setShowTariffBasisOptions(false)
    } catch (cause) {
      setTariffError(cause instanceof Error ? cause.message : 'خطا در محاسبه‌ی تعرفه')
    } finally {
      setCalculating(false)
      setCalculatingBasis(null)
    }
  }

  const saveFinancialEvent = async (values: EventFormValues, replaceEventId?: string): Promise<void> => {
    setServerError(null)
    setSuccessMessage(null)

    const payload: Record<string, unknown> = {
      projectId,
      eventType: values.eventType,
      eventDate: values.eventDate,
      description: values.description || undefined,
      paymentMethodId: values.eventType === 'payment' ? values.paymentMethodId : undefined,
      replaceEventId
    }

    if (values.eventType === 'discount' && values.discountMode === 'percent') {
      payload.discountMode = 'percent'
      payload.percent = Number(values.percent)
    } else {
      if (values.eventType === 'discount') payload.discountMode = 'fixed'
      payload.amount = Number(values.amount)
    }

    const res = await window.api.createFinancialEvent(payload)
    if (!res.ok) {
      setServerError(res.error?.message ?? 'خطای ناشناخته رخ داد')
      return
    }
    if (values.eventType === 'payment' && values.paymentMethodId) {
      localStorage.setItem(LAST_PAYMENT_METHOD_KEY, values.paymentMethodId)
    }
    reset({
      eventType: 'payment',
      discountMode: 'fixed',
      eventDate: todayAsIso(),
      paymentMethodId: values.paymentMethodId ?? ''
    })
    setPendingDuplicate(null)
    setSuccessMessage(
      replaceEventId
        ? `${EVENT_TYPE_LABELS[values.eventType]} قبلی جایگزین شد.`
        : values.eventType === 'payment'
          ? 'پرداخت ثبت شد؛ می‌توانید پرداخت بعدی را هم وارد کنید.'
          : 'رویداد مالی ثبت شد.'
    )
    setTariffNote(null)
    load()
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)
    setSuccessMessage(null)
    if (values.eventType === 'estimate' || values.eventType === 'discount' || values.eventType === 'payment') {
      const existing = events
        .filter((event) => event.eventType === values.eventType)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      if (existing.length > 0) {
        setPendingDuplicate({
          values,
          replaceEventId: existing[0].id,
          eventType: values.eventType,
          count: existing.length
        })
        return
      }
    }
    setSavingEvent(true)
    try {
      await saveFinancialEvent(values)
    } finally {
      setSavingEvent(false)
    }
  })

  const resolveDuplicate = async (replace: boolean): Promise<void> => {
    if (!pendingDuplicate || savingEvent) return
    setSavingEvent(true)
    try {
      await saveFinancialEvent(
        pendingDuplicate.values,
        replace ? pendingDuplicate.replaceEventId : undefined
      )
    } finally {
      setSavingEvent(false)
    }
  }

  return (
    <div className="space-y-4">
      <nav aria-label="بخش‌های امور مالی" className="grid grid-cols-3 gap-2">
        {FINANCIAL_VIEWS.map((item) => {
          const Icon = item.icon
          const selected = activeFinanceView === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveFinanceView(item.id)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 ${
                selected
                  ? 'border-brand-400/35 bg-brand-400/[0.08] text-neutral-100'
                  : 'border-neutral-800/80 bg-neutral-900/45 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
              }`}
            >
              <Icon size={14} />
              {item.title}
            </button>
          )
        })}
      </nav>

      {activeFinanceView === 'entry' && <section className="space-y-3" role="tabpanel">
      <div className="rounded-xl border border-neutral-800/80 bg-neutral-900/45 px-4 py-3">
        <h2 className="text-sm font-semibold text-neutral-100">ثبت رویداد مالی</h2>
        <p className="mt-1 text-xs text-neutral-500">ثبت برآورد، تخفیف، پرداخت یا استرداد</p>
      </div>
      <Card>
        <h3 className="mb-3 text-sm font-bold">ثبت رویداد مالی جدید</h3>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-neutral-400">نوع</label>
              <Select {...register('eventType')}>
                <option value="estimate">برآورد قیمتی</option>
                <option value="discount">تخفیف</option>
                <option value="payment">پرداخت</option>
                <option value="refund">استرداد</option>
              </Select>
            </div>

            {eventType === 'discount' ? (
              <div>
                <label className="mb-1 block text-xs text-neutral-400">نوع تخفیف</label>
                <Select {...register('discountMode')}>
                  <option value="fixed">مبلغ ثابت</option>
                  <option value="percent">درصد از برآورد</option>
                </Select>
              </div>
            ) : eventType === 'estimate' && tariffVersions.length > 0 ? (
              <div>
                <label className="mb-1 block text-xs text-neutral-400">سال تعرفه (برای محاسبه)</label>
                <Select
                  value={selectedTariffVersionId}
                  onChange={(e) => {
                    setSelectedTariffVersionId(e.target.value)
                    localStorage.setItem('manageOS.last-tariff-version', e.target.value)
                  }}
                >
                  {tariffVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} {v.isActive ? '(پیش‌فرض)' : ''}
                    </option>
                  ))}
                </Select>
              </div>
            ) : (
              <div />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {isPercentDiscount ? (
              <div>
                <label className="mb-1 block text-xs text-neutral-400">درصد تخفیف</label>
                <Input type="number" min={0} max={100} step="any" {...register('percent')} placeholder="مثلاً 66.6666666667" />
                {errors.percent && (
                  <p className="mt-1 text-xs text-red-400">{errors.percent.message}</p>
                )}
                {summary && watch('percent') && (
                  <p className="mt-1 text-xs text-neutral-500">
                    معادل تقریبی:{' '}
                    {formatToman(Math.round((Number(watch('percent')) / 100) * summary.estimateTotal))}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs text-neutral-400">مبلغ (تومان)</label>
                <Controller
                  control={control}
                  name="amount"
                  render={({ field }) => (
                    <AmountInput
                      id="financial-event-amount"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="0"
                    />
                  )}
                />
                {errors.amount && (
                  <p className="mt-1 text-xs text-red-400">{errors.amount.message}</p>
                )}
                {eventType === 'estimate' && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={() => void calculateEstimateByTariff(tariffBasis)}
                      disabled={calculating}
                      className="text-xs text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                    >
                      {calculating ? 'در حال محاسبه...' : '⚡ محاسبه خودکار طبق تعرفه (عمران)'}
                    </button>
                    {tariffNote && (
                      <p className="mt-1 text-[11px] text-neutral-500">{tariffNote}</p>
                    )}
                    {tariffError && (
                      <p className="mt-1 text-[11px] text-amber-500">{tariffError}</p>
                    )}
                    {showTariffBasisOptions && (
                      <div className="mt-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.045] p-3">
                        <p className="text-xs font-semibold text-neutral-200">مبنای محاسبه‌ی این پروژه را انتخاب کنید</p>
                        <p className="mt-1 text-[10px] leading-5 text-neutral-500">
                          انتخاب شما برای همین پروژه ذخیره می‌شود. در مبنای «هر دو»، تعداد سقف و متراژ باید با یک بازه منطبق باشند.
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {([
                            ['floors', 'تعداد سقف'],
                            ['area', 'متراژ'],
                            ['both', 'هر دو معیار']
                          ] as const).map(([basis, label]) => (
                            <button
                              key={basis}
                              type="button"
                              disabled={calculating}
                              aria-pressed={tariffBasis === basis}
                              onClick={() => void calculateEstimateByTariff(basis, true)}
                              className={`rounded-lg border px-2.5 py-2 text-[11px] transition-colors disabled:cursor-wait disabled:opacity-60 ${
                                tariffBasis === basis
                                  ? 'border-amber-200/30 bg-amber-200/10 text-amber-100'
                                  : 'border-neutral-700 bg-neutral-900/60 text-neutral-400 hover:border-amber-200/20 hover:text-neutral-200'
                              }`}
                            >
                              {calculatingBasis === basis ? 'در حال محاسبه...' : label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs text-neutral-400">تاریخ</label>
              <Controller
                control={control}
                name="eventDate"
                render={({ field }) => (
                  <JalaliDateInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} />
                )}
              />
            </div>
          </div>

          {eventType === 'payment' && (
            <div>
              <label className="mb-1 block text-xs text-neutral-400">روش پرداخت</label>
              <Select {...register('paymentMethodId')}>
                <option value="">— انتخاب کنید —</option>
                {paymentMethods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-neutral-400">توضیحات</label>
            <Input {...register('description')} />
          </div>

          {pendingDuplicate && (
            <div role="alertdialog" aria-labelledby="duplicate-financial-title" className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4">
              <h3 id="duplicate-financial-title" className="text-sm font-semibold text-amber-100">
                {EVENT_TYPE_LABELS[pendingDuplicate.eventType]} قبلی وجود دارد
              </h3>
              <p className="mt-1 text-xs leading-5 text-neutral-400">
                {pendingDuplicate.count.toLocaleString('fa-IR')} مورد از این نوع ثبت شده است. می‌توانید آخرین مورد را جایگزین کنید یا این مورد را جداگانه ثبت کنید.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" disabled={savingEvent} onClick={() => void resolveDuplicate(true)}>
                  جایگزینی آخرین مورد
                </Button>
                <Button type="button" variant="secondary" disabled={savingEvent} onClick={() => void resolveDuplicate(false)}>
                  ثبت جداگانه
                </Button>
                <Button type="button" variant="ghost" disabled={savingEvent} onClick={() => setPendingDuplicate(null)}>
                  انصراف
                </Button>
              </div>
            </div>
          )}

          {serverError && <p className="text-sm text-red-400">{serverError}</p>}
          {successMessage && <p role="status" className="text-sm text-emerald-300">{successMessage}</p>}

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting || savingEvent}>
              {isSubmitting || savingEvent ? 'در حال ذخیره...' : 'ثبت'}
            </Button>
          </div>
        </form>
      </Card>
      </section>}

      {activeFinanceView === 'fees' && <section className="space-y-3" role="tabpanel">
        <div className="rounded-xl border border-neutral-800/80 bg-neutral-900/45 px-4 py-3">
          <h2 className="text-sm font-semibold text-neutral-100">دستمزد مهر</h2>
          <p className="mt-1 text-xs text-neutral-500">ثبت و تسویه‌ی دستمزدهای حرفه‌ای؛ این مبالغ از پرداخت‌های پروژه جدا هستند.</p>
        </div>
        <ProfessionalFeesSection project={project} onChanged={load} />
      </section>}

      {activeFinanceView === 'history' && <section className="space-y-3" role="tabpanel">
      <div className="rounded-xl border border-neutral-800/80 bg-neutral-900/45 px-4 py-3">
        <h2 className="text-sm font-semibold text-neutral-100">تاریخچه‌ی مالی</h2>
        <p className="mt-1 text-xs text-neutral-500">مرور رویدادهای مالی ثبت‌شده برای این پروژه</p>
      </div>
      <Card>
        {events.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">هنوز رویداد مالی ثبت نشده.</p>
        ) : (
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-xs text-neutral-500">
                <th className="py-2 font-normal">تاریخ</th>
                <th className="py-2 font-normal">نوع</th>
                <th className="py-2 font-normal">مبلغ</th>
                <th className="py-2 font-normal">توضیحات</th>
              </tr>
            </thead>
            <tbody>
              {[...events].reverse().map((e) => (
                <tr key={e.id} className="border-b border-neutral-900 last:border-0">
                  <td className="py-2 text-neutral-400">
                    <DualDate date={e.eventDate} />
                  </td>
                  <td className="py-2">{EVENT_TYPE_LABELS[e.eventType] ?? e.eventType}</td>
                  <td className="py-2">
                    {formatToman(e.amount)}
                    {e.discountPercent != null && (
                      <span className="text-xs text-neutral-500"> ({e.discountPercent}٪)</span>
                    )}
                  </td>
                  <td className="py-2 text-neutral-400">{e.description ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      </section>}
    </div>
  )
}
