// Computes contract balances from financial events; values here are derived, not stored.
import { listProjects } from '../../database/repositories/projects'
import {
  listAllPaymentEvents,
  listFinancialEventsByProject,
  type FinancialEventType
} from '../../database/repositories/financialEvents'
import { getStamperFeeTotal } from '../professionalFeeService'

export type { FinancialEventType }

export interface FinancialSummary {
  estimateTotal: number
  discountTotal: number
  recordedDiscountTotal: number
  discountAdjustment: number
  contractAmount: number
  totalPayments: number
  balance: number
  stamperFeeTotal: number
  netOfficeShare: number
}

/**
 * طبق توضیح کاربر: «برآورد قیمتی» شامل ۱۰۰٪ مبلغ پروژه‌ست، و «مبلغ قرارداد» ممکنه به‌خاطر
 * تخفیف کمتر از برآورد باشه (مثلاً ۷۵٪ برآورد). این عدد هیچ‌وقت ذخیره نمی‌شه، همیشه لحظه‌ای
 * از روی رویدادهای مالی محاسبه می‌شه.
 */
export function computeFinancialSummary(projectId: string): FinancialSummary {
  const events = listFinancialEventsByProject(projectId)
  let estimateTotal = 0
  let latestEstimateCreatedAt = ''
  let discountTotal = 0
  let totalPayments = 0

  for (const event of events) {
    switch (event.eventType) {
      case 'estimate':
        // برآورد جدید جایگزین قبلی می‌شه (نه جمع): آخرین زمان ثبت واقعی معتبره.
        // برآوردهای قبلی همچنان در تاریخچه‌ی مالی به‌عنوان سابقه می‌مونن.
        if (event.createdAt >= latestEstimateCreatedAt) {
          latestEstimateCreatedAt = event.createdAt
          estimateTotal = event.amount
        }
        break
      case 'discount':
        discountTotal += event.amount
        break
      case 'payment':
        totalPayments += event.amount
        break
      case 'refund':
        totalPayments -= event.amount
        break
    }
  }

  const recordedDiscountTotal = discountTotal
  const maximumDiscount = Math.max(0, Math.min(estimateTotal, estimateTotal - totalPayments))
  discountTotal = Math.min(recordedDiscountTotal, maximumDiscount)
  const discountAdjustment = recordedDiscountTotal - discountTotal
  const contractAmount = Math.max(0, estimateTotal - discountTotal)
  const stamperFeeTotal = getStamperFeeTotal(projectId)
  return {
    estimateTotal,
    discountTotal,
    recordedDiscountTotal,
    discountAdjustment,
    contractAmount,
    totalPayments,
    balance: Math.max(0, contractAmount - totalPayments),
    stamperFeeTotal,
    netOfficeShare: contractAmount - stamperFeeTotal
  }
}

export function listFinancialEvents(projectId: string) {
  return listFinancialEventsByProject(projectId)
}

export function listPaymentEventsForReport() {
  return listAllPaymentEvents()
}

export function getProjectFinancialReport() {
  return listProjects().map((project) => {
    const summary = computeFinancialSummary(project.id)
    return {
      projectId: project.id,
      contractAmount: summary.contractAmount,
      totalReceived: summary.totalPayments,
      balance: summary.balance
    }
  })
}
