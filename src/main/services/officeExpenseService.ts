import {
  createOfficeExpense as createRecord,
  deleteOfficeExpense as deleteRecord,
  listOfficeExpenses as listRecords,
  type CreateOfficeExpenseInput
} from '../database/repositories/officeExpenses'

export type { CreateOfficeExpenseInput }

export function listOfficeExpenses() {
  return listRecords()
}

export function createOfficeExpense(input: CreateOfficeExpenseInput): string {
  const category = input.category.trim()
  if (!category || category.length > 120) {
    throw new Error('دسته‌بندی هزینه باید بین ۱ تا ۱۲۰ نویسه باشد.')
  }
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('مبلغ هزینه باید عدد صحیح و بزرگ‌تر از صفر باشد.')
  }
  if (!isValidIsoDate(input.expenseDate)) throw new Error('تاریخ هزینه معتبر نیست.')
  if (input.description && input.description.length > 2000) {
    throw new Error('توضیحات هزینه نمی‌تواند بیشتر از ۲۰۰۰ نویسه باشد.')
  }
  return createRecord({ ...input, category })
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function deleteOfficeExpense(id: string): void {
  deleteRecord(id)
}

export function getOfficeExpensesSummary(): { total: number; thisMonthTotal: number } {
  const items = listRecords()
  const total = items.reduce((sum, i) => sum + i.amount, 0)

  const now = new Date()
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const thisMonthTotal = items
    .filter((i) => i.expenseDate.startsWith(currentMonthPrefix))
    .reduce((sum, i) => sum + i.amount, 0)

  return { total, thisMonthTotal }
}
