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
import type { ProfessionalFeeRecord, ProjectRecord } from '@renderer/env'
import { Check, Pencil, X } from 'lucide-react'

const FEE_TYPE_LABELS: Record<string, string> = { checker: 'چکر', stamper: 'مهر' }

const feeSchema = z
  .object({
    personName: z.string().trim().min(1, 'نام الزامی است'),
    mode: z.enum(['fixed', 'perSquareMeter']),
    amount: z.string().optional(),
    rate: z.string().optional(),
    description: z.string().optional()
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'perSquareMeter') {
      const rate = Number(data.rate)
      if (!data.rate || !Number.isFinite(rate) || rate <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['rate'], message: 'نرخ الزامی است' })
      }
    } else {
      const amount = Number(data.amount)
      if (!data.amount || !Number.isSafeInteger(amount) || amount <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'مبلغ الزامی است' })
      }
    }
  })

type FeeFormValues = z.infer<typeof feeSchema>

interface Props {
  project: ProjectRecord
  onChanged: () => void
}

/** دستمزد «مهر»: نام کسر سهمیه‌کننده (ثبت‌شده در تب وضعیت و مرحله) خودکار پر می‌شه */
export function ProfessionalFeesSection({ project, onChanged }: Props): JSX.Element {
  const projectId = project.id
  const defaultName = project.quotaDeductorName ?? ''
  const [fees, setFees] = useState<ProfessionalFeeRecord[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const [editingSettlementId, setEditingSettlementId] = useState<string | null>(null)
  const [settlementDate, setSettlementDate] = useState('')
  const [settlementError, setSettlementError] = useState<string | null>(null)
  const [savingSettlement, setSavingSettlement] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<FeeFormValues>({
    resolver: zodResolver(feeSchema),
    defaultValues: { personName: defaultName, mode: 'fixed' }
  })

  const mode = watch('mode')
  const rate = watch('rate')
  const area = project.initialArea

  const load = (): void => {
    window.api.listProfessionalFees(projectId).then((res) => {
      if (res.ok && res.data) {
        setFees(res.data)
        setServerError(null)
      } else {
        setServerError(res.error?.message ?? 'بارگذاری دستمزدها ناموفق بود.')
      }
    }).catch((cause: unknown) => {
      setServerError(cause instanceof Error ? cause.message : 'بارگذاری دستمزدها ناموفق بود.')
    })
  }

  useEffect(load, [projectId])

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)
    const payload: Record<string, unknown> = {
      projectId,
      feeType: 'stamper',
      personName: values.personName,
      description: values.description || undefined
    }
    if (values.mode === 'perSquareMeter') payload.ratePerSquareMeter = Number(values.rate)
    else payload.amount = Number(values.amount)

    const res = await window.api.createProfessionalFee(payload)
    if (!res.ok) {
      setServerError(res.error?.message ?? 'خطای ناشناخته رخ داد')
      return
    }
    reset({ personName: defaultName, mode: 'fixed', amount: '', rate: '', description: '' })
    load()
    onChanged()
  })

  const handleToggleSettled = async (fee: ProfessionalFeeRecord): Promise<void> => {
    if (!fee.settled) {
      setSettlementError(null)
      setSettlementDate(todayAsIso())
      setEditingSettlementId(fee.id)
      return
    }
    const result = await window.api.updateProfessionalFee(
      fee.id,
      projectId,
      fee.personName,
      fee.feeType,
      { settled: false, settledAt: null }
    )
    if (!result.ok) {
      setSettlementError(result.error?.message ?? 'لغو تسویه ناموفق بود.')
      return
    }
    setEditingSettlementId(null)
    load()
    onChanged()
  }

  const beginSettlementDateEdit = (fee: ProfessionalFeeRecord): void => {
    setSettlementDate(fee.settledAt?.slice(0, 10) ?? todayAsIso())
    setSettlementError(null)
    setEditingSettlementId(fee.id)
  }

  const saveSettlement = async (fee: ProfessionalFeeRecord): Promise<void> => {
    if (!settlementDate) {
      setSettlementError('تاریخ تسویه را انتخاب کنید.')
      return
    }
    setSavingSettlement(true)
    setSettlementError(null)
    try {
      const result = await window.api.updateProfessionalFee(
        fee.id,
        projectId,
        fee.personName,
        fee.feeType,
        {
          settled: true,
          amountPaid: fee.amountDue,
          settledAt: settlementDate,
          settlementDateOnly: fee.settled
        }
      )
      if (!result.ok) {
        setSettlementError(result.error?.message ?? 'ثبت تاریخ تسویه ناموفق بود.')
        return
      }
      setEditingSettlementId(null)
      load()
      onChanged()
    } catch (cause) {
      setSettlementError(cause instanceof Error ? cause.message : 'ثبت تاریخ تسویه ناموفق بود.')
    } finally {
      setSavingSettlement(false)
    }
  }

  const handleDelete = async (id: string): Promise<void> => {
    setSettlementError(null)
    try {
      const result = await window.api.deleteProfessionalFee(id)
      if (!result.ok) {
        setSettlementError(result.error?.message ?? 'حذف دستمزد ناموفق بود.')
        return
      }
      load()
      onChanged()
    } catch (cause) {
      setSettlementError(cause instanceof Error ? cause.message : 'حذف دستمزد ناموفق بود.')
    }
  }

  return (
    <Card>
      <h3 className="mb-1 text-sm font-bold">دستمزد مهر</h3>
      <p className="mb-3 text-xs text-neutral-500">
        پرداخت دفتر به مهندس مهر، جدا از پرداختی که از مالک دریافت می‌شه. این مبلغ از مبلغ قرارداد کسر و
        «مانده‌ی واقعی (سهم دفتر)» محاسبه می‌شه.
      </p>

      {fees.length > 0 && (
        <table className="mb-4 w-full text-right text-sm">
          <thead>
            <tr className="border-b border-neutral-800 text-xs text-neutral-500">
              <th className="py-2 font-normal">نوع</th>
              <th className="py-2 font-normal">نام</th>
              <th className="py-2 font-normal">مبلغ</th>
              <th className="py-2 font-normal">وضعیت</th>
              <th className="py-2 font-normal">تاریخ تسویه</th>
              <th className="py-2 font-normal"></th>
            </tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={f.id} className="border-b border-neutral-900 last:border-0">
                <td className="py-2">{FEE_TYPE_LABELS[f.feeType]}</td>
                <td className="py-2">{f.personName}</td>
                <td className="py-2">
                  {formatToman(f.amountDue)}
                  {f.description && <div className="text-[11px] text-neutral-500">{f.description}</div>}
                </td>
                <td className="py-2">
                  <span className={f.settled ? 'text-emerald-400' : 'text-amber-400'}>
                    {f.settled ? 'تسویه شده' : 'تسویه‌نشده'}
                  </span>
                </td>
                <td className="min-w-44 py-2 text-neutral-400">
                  {editingSettlementId === f.id ? (
                    <JalaliDateInput value={settlementDate} onChange={setSettlementDate} />
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <DualDate date={f.settledAt} />
                      {f.settled && (
                        <button
                          type="button"
                          onClick={() => beginSettlementDateEdit(f)}
                          aria-label="ویرایش تاریخ تسویه"
                          title="ویرایش تاریخ تسویه"
                          className="rounded-md p-1 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap py-2">
                  {editingSettlementId === f.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void saveSettlement(f)}
                        disabled={savingSettlement || !settlementDate}
                        aria-label={f.settled ? 'ذخیره تاریخ تسویه' : 'ثبت تسویه با این تاریخ'}
                        title={f.settled ? 'ذخیره تاریخ' : 'ثبت تسویه'}
                        className="ml-1 rounded-md p-1.5 text-emerald-300 hover:bg-emerald-400/10 disabled:opacity-50"
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSettlementId(null)}
                        disabled={savingSettlement}
                        aria-label="لغو ویرایش تاریخ"
                        className="ml-1 rounded-md p-1.5 text-neutral-500 hover:bg-neutral-800"
                      >
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => void handleToggleSettled(f)} className="ml-2 text-xs text-emerald-400 hover:text-emerald-300">
                      {f.settled ? 'لغو تسویه' : 'ثبت تسویه'}
                    </button>
                  )}
                  <button onClick={() => handleDelete(f.id)} className="text-xs text-red-400 hover:text-red-300">
                    حذف
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {settlementError && <p role="alert" className="mb-3 text-xs text-rose-300">{settlementError}</p>}
      {serverError && <p role="alert" className="mb-3 text-xs text-rose-300">{serverError}</p>}

      <form onSubmit={onSubmit} className="space-y-3 border-t border-neutral-800 pt-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-neutral-400">نام مهندس مهر</label>
            <Input {...register('personName')} />
            {errors.personName && <p className="mt-1 text-xs text-red-400">{errors.personName.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-400">روش محاسبه‌ی مبلغ</label>
            <Select {...register('mode')}>
              <option value="fixed">مبلغ ثابت</option>
              <option value="perSquareMeter">نرخ هر متر مربع × متراژ پروژه</option>
            </Select>
          </div>
        </div>

        {mode === 'perSquareMeter' ? (
          <div>
            <label className="mb-1 block text-xs text-neutral-400">نرخ هر متر مربع (تومان)</label>
            <Controller
              control={control}
              name="rate"
              render={({ field }) => (
                <AmountInput value={field.value ?? ''} onChange={field.onChange} placeholder="0" />
              )}
            />
            {errors.rate && <p className="mt-1 text-xs text-red-400">{errors.rate.message}</p>}
            <p className="mt-1 text-xs text-neutral-500">
              {area
                ? `متراژ پروژه: ${area} متر${rate ? ` ← مبلغ: ${formatToman(Math.round(Number(rate) * area))}` : ''}`
                : 'متراژ پروژه هنوز ثبت نشده (از تب کلیات/ویرایش ثبت کنید).'}
            </p>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs text-neutral-400">مبلغ (تومان)</label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <AmountInput value={field.value ?? ''} onChange={field.onChange} placeholder="0" />
              )}
            />
            {errors.amount && <p className="mt-1 text-xs text-red-400">{errors.amount.message}</p>}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs text-neutral-400">توضیحات</label>
          <Input {...register('description')} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'در حال ذخیره...' : '+ افزودن'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
