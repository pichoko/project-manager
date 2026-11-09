import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Bell, CalendarClock, Check, Clock3, RotateCcw, X } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import { MetricCard } from '@renderer/shared/ui/MetricCard'
import { Input } from '@renderer/shared/ui/Input'
import { Select } from '@renderer/shared/ui/Select'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { JalaliDateInput } from '@renderer/shared/ui/JalaliDateInput'
import { todayAsIso } from '@renderer/shared/jalali'
import type { ProjectRecord, ReminderPriority, ReminderRecord } from '@renderer/env'

interface ReminderManagerProps {
  projectId?: string
  openCreateOnMount?: boolean
}

const priorityLabels: Record<ReminderPriority, string> = {
  low: 'کم',
  medium: 'معمولی',
  high: 'زیاد'
}

export function ReminderManager({ projectId, openCreateOnMount = false }: ReminderManagerProps): JSX.Element {
  const [items, setItems] = useState<ReminderRecord[]>([])
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState(projectId ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState(todayAsIso())
  const [dueTime, setDueTime] = useState('')
  const [priority, setPriority] = useState<ReminderPriority>('medium')
  const [showHistory, setShowHistory] = useState(false)
  const [createOpen, setCreateOpen] = useState(!projectId)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async (): Promise<void> => {
    setLoading(true)
    const res = await window.api.listReminders(projectId)
    setLoading(false)
    if (res.ok && res.data) {
      setItems(res.data)
      setError(null)
    } else {
      setError(res.error?.message ?? 'خطا در دریافت یادآورها')
    }
  }

  useEffect(() => {
    void load()
    if (!projectId) {
      window.api.listProjects().then((res) => {
        if (res.ok && res.data) setProjects(res.data)
        else setError(res.error?.message ?? 'خطا در دریافت پروژه‌ها')
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  useEffect(() => {
    if (openCreateOnMount) setCreateOpen(true)
  }, [openCreateOnMount])

  const handleCreate = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const res = await window.api.createReminder({
      projectId: projectId ?? (selectedProjectId || undefined),
      title,
      description: description.trim() || undefined,
      dueDate,
      dueTime: dueTime || undefined,
      priority
    })
    setSaving(false)
    if (!res.ok) {
      setError(res.error?.message ?? 'خطا در ثبت یادآور')
      return
    }
    setTitle('')
    setDescription('')
    setDueDate(todayAsIso())
    setDueTime('')
    setPriority('medium')
    await load()
    window.dispatchEvent(new Event('manageos:reminders-changed'))
  }

  const handleStatusChange = async (
    item: ReminderRecord,
    status: ReminderRecord['status']
  ): Promise<void> => {
    setError(null)
    const res = await window.api.updateReminderStatus(item.id, status)
    if (!res.ok) {
      setError(res.error?.message ?? 'خطا در تغییر وضعیت یادآور')
      return
    }
    await load()
    window.dispatchEvent(new Event('manageos:reminders-changed'))
  }

  const visibleItems = items.filter((item) =>
    showHistory ? item.status !== 'pending' : item.status === 'pending'
  )
  const today = todayAsIso()
  const pendingItems = items.filter((item) => item.status === 'pending')
  const overdueCount = pendingItems.filter((item) => item.dueDate < today).length
  const dueTodayCount = pendingItems.filter((item) => item.dueDate === today).length
  const highPriorityCount = pendingItems.filter((item) => item.priority === 'high').length

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard
          label="یادآورهای باز"
          value={loading ? '…' : pendingItems.length.toLocaleString('fa-IR')}
          detail="در انتظار پیگیری"
          icon={Bell}
          accentClassName="text-sky-300"
        />
        <MetricCard
          label="عقب‌افتاده"
          value={loading ? '…' : overdueCount.toLocaleString('fa-IR')}
          detail="سررسید گذشته"
          icon={AlertCircle}
          accentClassName={overdueCount > 0 ? 'text-red-300' : 'text-emerald-300'}
        />
        <MetricCard
          label="امروز · اولویت بالا"
          value={loading ? '…' : `${dueTodayCount.toLocaleString('fa-IR')} · ${highPriorityCount.toLocaleString('fa-IR')}`}
          detail="موعد امروز · کل موارد فوری"
          icon={CalendarClock}
          accentClassName={highPriorityCount > 0 ? 'text-amber-300' : 'text-neutral-100'}
        />
      </div>

      <CollapsibleSection title="یادآور جدید" description="یک پیگیری با تاریخ و اولویت ثبت کنید" guide="عنوان و تاریخ سررسید الزامی‌اند. در نمای عمومی می‌توانید یادآور را به یک پروژه وصل کنید؛ بدون انتخاب پروژه، یادآور عمومی می‌ماند. اولویت و ساعت به مرتب‌سازی کمک می‌کنند." icon={Bell} open={createOpen} onOpenChange={setCreateOpen} nested={Boolean(projectId)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-neutral-400">عنوان پیگیری *</label>
              <Input
                id={projectId ? 'project-reminder-title' : undefined}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                maxLength={200}
                autoFocus={Boolean(projectId && openCreateOnMount)}
                placeholder="مثلاً تماس با مالک برای تأیید نقشه"
              />
            </div>
            {!projectId && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-neutral-400">پروژه (اختیاری)</label>
                <Select
                  value={selectedProjectId}
                  onChange={(event) => setSelectedProjectId(event.target.value)}
                >
                  <option value="">یادآور عمومی</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.projectNumber} · {project.projectName || project.ownerName}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs text-neutral-400">تاریخ سررسید *</label>
              <JalaliDateInput value={dueDate} onChange={setDueDate} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-neutral-400">ساعت (اختیاری)</label>
              <Input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-neutral-400">اولویت</label>
              <Select
                value={priority}
                onChange={(event) => setPriority(event.target.value as ReminderPriority)}
              >
                <option value="low">کم</option>
                <option value="medium">معمولی</option>
                <option value="high">زیاد</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-neutral-400">توضیحات (اختیاری)</label>
              <Input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={2000}
              />
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving || !title.trim() || !dueDate}>
              {saving ? 'در حال ذخیره...' : 'ثبت یادآور'}
            </Button>
          </div>
        </form>
      </CollapsibleSection>

      <CollapsibleSection
        title={showHistory ? 'یادآورهای بایگانی‌شده' : 'یادآورهای باز'}
        description="موعدها و پیگیری‌های ثبت‌شده"
        guide="فهرست باز، مواردی را نشان می‌دهد که هنوز نیاز به پیگیری دارند. از دکمه‌ی بالای فهرست برای دیدن انجام‌شده‌ها یا لغوشده‌ها استفاده کنید؛ وضعیت هر مورد را از عملیات کنار همان ردیف تغییر دهید."
        badge={visibleItems.length.toLocaleString('fa-IR')}
        icon={CalendarClock}
        nested={Boolean(projectId)}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-neutral-500">
              {showHistory ? 'پیگیری‌های انجام‌شده یا لغوشده' : 'موعدهای باز به ترتیب ثبت'}
            </p>
            <div className="flex rounded-xl border border-neutral-800 bg-neutral-950/60 p-1">
              {([false, true] as const).map((history) => (
                <button
                  key={String(history)}
                  type="button"
                  onClick={() => setShowHistory(history)}
                  aria-pressed={showHistory === history}
                  className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${
                    showHistory === history
                      ? 'bg-brand-500/15 text-brand-200'
                      : 'text-neutral-500 hover:text-neutral-200'
                  }`}
                >
                  {history ? 'بایگانی' : 'باز'}
                </button>
              ))}
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          {loading ? (
            <p className="py-8 text-center text-sm text-neutral-500">در حال بارگذاری...</p>
          ) : visibleItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">
              {showHistory ? 'یادآور بایگانی‌شده‌ای وجود ندارد.' : 'یادآور بازی وجود ندارد.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {visibleItems.map((item) => {
                const overdue = item.dueDate < today
                const projectLabel = item.projectNumber
                  ? `${item.projectNumber} · ${item.projectName || item.ownerName}`
                  : null
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800/70 bg-neutral-950/35 px-3.5 py-3 transition-colors hover:border-neutral-700"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-neutral-100">{item.title}</span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                            item.priority === 'high'
                              ? 'bg-red-400/10 text-red-300'
                              : item.priority === 'low'
                                ? 'bg-neutral-800 text-neutral-400'
                                : 'bg-amber-400/10 text-amber-300'
                          }`}
                        >
                          اولویت {priorityLabels[item.priority]}
                        </span>
                        {overdue && item.status === 'pending' && (
                          <span className="rounded-full border border-rose-400/20 bg-rose-400/10 px-2.5 py-1 text-[10px] font-medium text-rose-300">
                            سررسید گذشته
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-500">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock size={12} />
                          <DualDate date={item.dueDate} />
                        </span>
                        {item.dueTime && (
                          <span className="inline-flex items-center gap-1">
                            <Clock3 size={12} />
                            {item.dueTime}
                          </span>
                        )}
                        {projectLabel && <span>{projectLabel}</span>}
                        {item.status !== 'pending' && (
                          <span>{item.status === 'done' ? 'انجام‌شده' : 'لغوشده'}</span>
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-2 text-xs text-neutral-400">{item.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {item.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(item, 'done')}
                            title="علامت‌گذاری به‌عنوان انجام‌شده"
                            aria-label="علامت‌گذاری به‌عنوان انجام‌شده"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-emerald-300 transition-colors hover:bg-emerald-400/10"
                          >
                            <Check size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(item, 'cancelled')}
                            title="لغو یادآور"
                            aria-label="لغو یادآور"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-red-300"
                          >
                            <X size={16} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(item, 'pending')}
                          title="بازگرداندن به یادآورهای باز"
                          aria-label="بازگرداندن یادآور"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-emerald-300"
                        >
                          <RotateCcw size={15} />
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </CollapsibleSection>
    </div>
  )
}
