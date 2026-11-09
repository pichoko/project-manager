import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import { MetricCard } from '@renderer/shared/ui/MetricCard'
import { Input } from '@renderer/shared/ui/Input'
import { AmountInput } from '@renderer/shared/ui/AmountInput'
import { JalaliDateInput } from '@renderer/shared/ui/JalaliDateInput'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { formatToman } from '@renderer/shared/format'
import { todayAsIso } from '@renderer/shared/jalali'
import type { OfficeExpenseRecord, OfficeExpensesSummary } from '@renderer/env'
import { CirclePlus, ReceiptText, Wallet } from 'lucide-react'

const expenseSchema = z.object({
  category: z.string().trim().min(1, 'دسته‌بندی الزامی است').max(120, 'دسته‌بندی نمی‌تواند بیشتر از ۱۲۰ نویسه باشد'),
  amount: z.string().refine((value) => Number.isSafeInteger(Number(value)) && Number(value) > 0, 'مبلغ باید عدد صحیح و بزرگ‌تر از صفر باشد'),
  expenseDate: z.string().min(1, 'تاریخ الزامی است'),
  description: z.string().max(2000, 'توضیحات نمی‌تواند بیشتر از ۲۰۰۰ نویسه باشد').optional()
})

type ExpenseFormValues = z.infer<typeof expenseSchema>

export function OfficeExpensesPage(): JSX.Element {
  const [expenses, setExpenses] = useState<OfficeExpenseRecord[]>([])
  const [summary, setSummary] = useState<OfficeExpensesSummary | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { expenseDate: todayAsIso() }
  })

  const load = (): void => {
    setLoadError(null)
    Promise.all([window.api.listOfficeExpenses(), window.api.getOfficeExpensesSummary()])
      .then(([expensesResponse, summaryResponse]) => {
        const errors = [
          !expensesResponse.ok ? expensesResponse.error?.message : null,
          !summaryResponse.ok ? summaryResponse.error?.message : null
        ].filter((message): message is string => Boolean(message))
        if (errors.length > 0) {
          setLoadError(errors.join(' '))
          return
        }
        if (expensesResponse.ok && expensesResponse.data) setExpenses(expensesResponse.data)
        if (summaryResponse.ok && summaryResponse.data) setSummary(summaryResponse.data)
      })
      .catch((cause: unknown) => {
        setLoadError(cause instanceof Error ? cause.message : 'بارگذاری هزینه‌ها ناموفق بود.')
      })
  }

  useEffect(load, [])

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)
    const res = await window.api.createOfficeExpense({
      category: values.category,
      amount: Number(values.amount),
      expenseDate: values.expenseDate,
      description: values.description || undefined
    })
    if (!res.ok) {
      setServerError(res.error?.message ?? 'خطای ناشناخته رخ داد')
      return
    }
    reset({ category: '', amount: '', expenseDate: todayAsIso(), description: '' })
    load()
  })

  const handleDelete = async (id: string): Promise<void> => {
    setActionError(null)
    try {
      const response = await window.api.deleteOfficeExpense(id)
      if (!response.ok) {
        setActionError(response.error?.message ?? 'حذف هزینه ناموفق بود.')
        return
      }
      load()
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'حذف هزینه ناموفق بود.')
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <p className="mb-1.5 text-xs font-medium text-emerald-300">فضای کاری / امور مالی</p>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-50">هزینه‌های دفتر</h1>
        <p className="mt-1.5 text-sm text-neutral-400">هزینه‌های جاری دفتر را ثبت و روند پرداخت‌ها را مرور کنید.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <MetricCard
          label="مجموع هزینه‌ها"
          value={formatToman(summary?.total ?? 0)}
          icon={Wallet}
          accentClassName="text-neutral-100"
        />
        <MetricCard
          label="هزینه‌های این ماه"
          value={formatToman(summary?.thisMonthTotal ?? 0)}
          detail="جمع هزینه‌های ماه جاری"
          icon={CirclePlus}
          accentClassName="text-amber-300"
        />
        <MetricCard
          label="تعداد ثبت‌ها"
          value={expenses.length.toLocaleString('fa-IR')}
          detail="هزینه‌های ثبت‌شده"
          icon={ReceiptText}
          accentClassName="text-sky-300"
        />
      </div>

      <CollapsibleSection title="ثبت هزینه‌ی جدید" description="ثبت یک هزینه‌ی جدید برای دفتر" guide="دسته، مبلغ و تاریخ را تکمیل کنید؛ مبلغ باید به تومان و بزرگ‌تر از صفر باشد. توضیحات برای نام فروشنده یا علت هزینه اختیاری است. بعد از ثبت، جمع‌های صفحه به‌روز می‌شوند." icon={CirclePlus}>
        <Card>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="expense-category" className="mb-1 block text-xs text-neutral-400">دسته‌بندی</label>
              <Input id="expense-category" {...register('category')} placeholder="مثلاً اجاره، برق، اینترنت..." />
              {errors.category && (
                <p className="mt-1 text-xs text-red-400">{errors.category.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="expense-amount" className="mb-1 block text-xs text-neutral-400">مبلغ (تومان)</label>
              <Controller
                control={control}
                name="amount"
                render={({ field }) => (
                  <AmountInput id="expense-amount" value={field.value ?? ''} onChange={field.onChange} placeholder="0" />
                )}
              />
              {errors.amount && (
                <p className="mt-1 text-xs text-red-400">{errors.amount.message}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="expense-date" className="mb-1 block text-xs text-neutral-400">تاریخ</label>
            <Controller
              control={control}
              name="expenseDate"
              render={({ field }) => (
                <JalaliDateInput id="expense-date" value={field.value} onChange={field.onChange} />
              )}
            />
          </div>

          <div>
            <label htmlFor="expense-description" className="mb-1 block text-xs text-neutral-400">توضیحات</label>
            <Input id="expense-description" {...register('description')} />
          </div>

          {serverError && <p role="alert" className="text-sm text-red-400">{serverError}</p>}

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'در حال ذخیره...' : 'ثبت هزینه'}
            </Button>
          </div>
        </form>
        </Card>
      </CollapsibleSection>

      <CollapsibleSection title="تاریخچه‌ی هزینه‌ها" description="مشاهده و مدیریت هزینه‌های ثبت‌شده" guide="هزینه‌ها را همراه تاریخ شمسی، دسته و مبلغ مرور کنید. حذف، هزینه را از جمع‌ها خارج می‌کند؛ مبلغ و ردیف را قبل از اقدام بررسی کنید." icon={ReceiptText}>
        <Card>
        {(loadError || actionError) && (
          <p role="alert" className="mb-3 rounded-lg bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
            {[loadError, actionError].filter(Boolean).join(' ')}
          </p>
        )}
        {expenses.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">هنوز هزینه‌ای ثبت نشده.</p>
        ) : (
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-xs text-neutral-500">
                <th className="py-2 font-normal">تاریخ</th>
                <th className="py-2 font-normal">دسته‌بندی</th>
                <th className="py-2 font-normal">مبلغ</th>
                <th className="py-2 font-normal">توضیحات</th>
                <th className="py-2 font-normal"></th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id} className="border-b border-neutral-900 last:border-0">
                  <td className="py-2 text-neutral-400">
                    <DualDate date={e.expenseDate} />
                  </td>
                  <td className="py-2">{e.category}</td>
                  <td className="py-2">{formatToman(e.amount)}</td>
                  <td className="py-2 text-neutral-400">{e.description ?? '—'}</td>
                  <td className="py-2">
                    <button
                      onClick={() => handleDelete(e.id)}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        </Card>
      </CollapsibleSection>
    </div>
  )
}
