// Stable service facade: IPC and other services import finance operations from this module.
export {
  computeFinancialSummary,
  getProjectFinancialReport,
  listFinancialEvents,
  listPaymentEventsForReport
} from './financial/summary'
export type { FinancialEventType, FinancialSummary } from './financial/summary'

export {
  getPaymentTotalsSummary,
  getPaymentsAnalytics,
  groupOutstandingByReferrer
} from './financial/analytics'
export type {
  OutstandingByReferrer,
  OutstandingProject,
  PaymentTotalsSummary,
  PaymentsAnalytics
} from './financial/analytics'

export { createFinancialEvent } from './financial/events'
export type { CreateFinancialEventRequest } from './financial/events'
