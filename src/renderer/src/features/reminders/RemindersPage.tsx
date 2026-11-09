import { ReminderManager } from './ReminderManager'
import { ReminderCalendar } from './ReminderCalendar'

export function RemindersPage(): JSX.Element {
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <p className="mb-1.5 text-xs font-medium text-brand-300">فضای کاری / پیگیری‌ها</p>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-50">یادآورها</h1>
        <p className="mt-1.5 text-sm text-neutral-400">
          موعدها را در تقویم مرور کنید و پیگیری‌های باز را از همین صفحه انجام دهید.
        </p>
      </div>
      <ReminderManager />
      <ReminderCalendar />
    </div>
  )
}
