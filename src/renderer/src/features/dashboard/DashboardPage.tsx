import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import { formatToman } from '@renderer/shared/format'
import { formatJalali, todayAsIso } from '@renderer/shared/jalali'
import type { DashboardData, RecentProjectItem, ReminderRecord } from '@renderer/env'
import {
  ArrowLeft,
  BellRing,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CircleDollarSign,
  Clock3,
  FolderKanban,
  HandCoins,
  Plus,
  Sparkles,
  WalletCards,
  X
} from 'lucide-react'

type DashboardDetailsType = 'active' | 'overdue' | 'today' | 'receivables'

interface DashboardDialogState {
  type: DashboardDetailsType
}

export function DashboardPage(): JSX.Element {
  const navigate = useNavigate()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [completingReminderId, setCompletingReminderId] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [dialog, setDialog] = useState<DashboardDialogState | null>(null)
  const [expandedReferrer, setExpandedReferrer] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = async (): Promise<void> => {
      try {
        const response = await window.api.getDashboardData()
        if (!active) return
        if (response.ok && response.data) {
          setData(response.data)
          setError(null)
        } else {
          setError(response.error?.message ?? 'خطا در دریافت اطلاعات داشبورد')
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'خطا در دریافت اطلاعات داشبورد')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [refreshKey])

  const todayIso = todayAsIso()
  const todayJalali = formatJalali(todayIso)
  const reminders = [...(data?.upcomingReminders ?? [])].sort((left, right) => {
    const leftUrgency = left.dueDate < todayIso ? 0 : left.dueDate === todayIso ? 1 : left.priority === 'high' ? 2 : 3
    const rightUrgency = right.dueDate < todayIso ? 0 : right.dueDate === todayIso ? 1 : right.priority === 'high' ? 2 : 3
    return leftUrgency - rightUrgency || left.dueDate.localeCompare(right.dueDate)
  }).map((item) => ({ item, date: item.dueDate }))
  const reminderGroups = [
    { id: 'overdue', label: 'عقب‌افتاده', items: reminders.filter((item) => item.date < todayIso) },
    { id: 'today', label: 'امروز', items: reminders.filter((item) => item.date === todayIso) },
    { id: 'later', label: 'بعداً', items: reminders.filter((item) => item.date > todayIso) }
  ].filter((group) => group.items.length > 0)
  const overdueReminderCount = data?.upcomingReminders.filter((item) => item.dueDate < todayIso).length ?? 0
  const dueTodayCount = data?.upcomingReminders.filter((item) => item.dueDate === todayIso).length ?? 0
  const priorityRank = { high: 0, medium: 1, low: 2 }
  const compareReminderUrgency = (
    left: { item: ReminderRecord; date: string },
    right: { item: ReminderRecord; date: string }
  ): number =>
    priorityRank[left.item.priority] - priorityRank[right.item.priority] ||
    left.date.localeCompare(right.date) ||
    (left.item.dueTime ?? '99:99').localeCompare(right.item.dueTime ?? '99:99')
  const overdueReminder = reminders
    .filter((reminder) => reminder.date < todayIso)
    .sort(compareReminderUrgency)[0]
  const reminderDueToday = reminders
    .filter((reminder) => reminder.date === todayIso)
    .sort(compareReminderUrgency)[0]
  const highPriorityReminder = reminders
    .filter((reminder) => reminder.date > todayIso && reminder.item.priority === 'high')
    .sort(compareReminderUrgency)[0]
  const nextReminder = reminders
    .filter((reminder) => reminder.date > todayIso)
    .sort(compareReminderUrgency)[0]
  const biggestReceivable = data?.projectsNeedingAttention.reduce(
    (largest, project) => !largest || project.balance > largest.balance ? project : largest,
    undefined as DashboardData['projectsNeedingAttention'][number] | undefined
  )
  const latestProject = data?.recentProjects[0]
  const dashboardReferrers = data?.outstandingByReferrer ?? []

  const reminderDestination = (reminder: ReminderRecord): string =>
    reminder.projectId ? `/projects/${reminder.projectId}` : '/reminders'
  const reminderAction = (reminder: ReminderRecord): string =>
    reminder.projectId ? 'بازکردن پرونده' : 'مدیریت یادآور'
  const reminderContext = (reminder: ReminderRecord): string =>
    reminder.projectNumber ? ` · پرونده‌ی ${reminder.projectNumber}` : ''
  const todayFocus = overdueReminder
    ? {
        title: 'اول این پیگیری عقب‌افتاده را تعیین تکلیف کن',
        detail: `«${overdueReminder.item.title}»${reminderContext(overdueReminder.item)} · موعد ${formatJalali(overdueReminder.date)} گذشته است.`,
        action: reminderAction(overdueReminder.item),
        to: reminderDestination(overdueReminder.item)
      }
    : reminderDueToday
        ? {
            title: 'این یادآور را امروز انجام بده',
            detail: `«${reminderDueToday.item.title}»${reminderContext(reminderDueToday.item)}${reminderDueToday.item.dueTime ? ` · ساعت ${reminderDueToday.item.dueTime}` : ''}.`,
            action: reminderAction(reminderDueToday.item),
            to: reminderDestination(reminderDueToday.item)
          }
        : highPriorityReminder
          ? {
              title: 'برای این پیگیری مهم آماده شو',
              detail: `«${highPriorityReminder.item.title}»${reminderContext(highPriorityReminder.item)} · موعد ${formatJalali(highPriorityReminder.date)} است.`,
              action: reminderAction(highPriorityReminder.item),
              to: reminderDestination(highPriorityReminder.item)
            }
          : nextReminder
            ? {
                title: 'نزدیک‌ترین موعد را از دست نده',
                detail: `«${nextReminder.item.title}»${reminderContext(nextReminder.item)} · موعد ${formatJalali(nextReminder.date)} است.`,
                action: reminderAction(nextReminder.item),
                to: reminderDestination(nextReminder.item)
              }
            : biggestReceivable
              ? {
                  title: 'این پرونده بیشترین مانده‌ی باز را دارد',
                  detail: `پرونده‌ی ${biggestReceivable.projectNumber} · ${biggestReceivable.projectName || biggestReceivable.ownerName} · ${formatToman(biggestReceivable.balance)}.`,
                  action: 'بازکردن پرونده',
                  to: `/projects/${biggestReceivable.id}`
                }
              : latestProject
                ? {
                    title: 'یک پیگیری برای پرونده‌ی اخیر برنامه‌ریزی کن',
                    detail: `پرونده‌ی ${latestProject.projectNumber} را مرور کن و اگر لازم است موعد بعدی را ثبت کن.`,
                    action: 'مرور پرونده',
                    to: `/projects/${latestProject.id}`
                  }
                : {
                    title: 'برای شروع، اولین پروژه را ثبت کن',
                    detail: 'با ثبت پروژه می‌توانی پیگیری‌ها و وضعیت کارهای روزانه را در داشبورد ببینی.',
                    action: 'ثبت پروژه',
                    to: '/projects/new'
                  }

  const completeReminder = async (id: string): Promise<void> => {
    setCompletingReminderId(id)
    setActionError(null)
    try {
      const response = await window.api.updateReminderStatus(id, 'done')
      if (!response.ok) {
        setActionError(response.error?.message ?? 'ثبت انجام یادآور ناموفق بود.')
        return
      }
      window.dispatchEvent(new Event('manageos:reminders-changed'))
      setRefreshKey((key) => key + 1)
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'ثبت انجام یادآور ناموفق بود.')
    } finally {
      setCompletingReminderId(null)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-110px)] max-w-7xl flex-col gap-4">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-brand-300">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
            فضای کاری شما
            <span className="text-neutral-700">/</span>
            <span className="text-neutral-400">{todayJalali}</span>
            <span dir="ltr" className="text-neutral-600">{todayIso}</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-50 sm:text-2xl">سلام، خوش اومدی</h1>
          <p className="mt-1 text-xs text-neutral-500">نمای روزانه‌ی پروژه‌ها و پیگیری‌ها؛ خالص دریافتی با مبنای یکسان صفحه‌ی پرداخت‌ها</p>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <Button className="py-2" onClick={() => navigate('/projects/new')}>
            <Plus size={15} />
            پروژه‌ی جدید
          </Button>
        </div>
      </section>

      {loading ? (
        <Card className="py-10 text-center text-sm text-neutral-400">در حال آماده‌سازی فضای کاری...</Card>
      ) : error || !data ? (
        <Card className="py-10 text-center">
          <p role="alert" className="text-sm text-red-300">{error ?? 'خطا در دریافت اطلاعات داشبورد'}</p>
          <Button className="mt-4 py-2" variant="secondary" onClick={() => setRefreshKey((key) => key + 1)}>تلاش دوباره</Button>
        </Card>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-6 xl:grid-cols-5" aria-label="شاخص‌های کلیدی">
            <Link to="/projects" aria-label="رفتن به فهرست همه‌ی پروژه‌ها" className="rounded-2xl text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/60 lg:col-span-2 xl:col-span-1">
              <StatCard
                label="کل پروژه‌ها"
                value={data.totalProjects.toLocaleString('fa-IR')}
                detail="مشاهده‌ی همه‌ی پروژه‌ها"
                icon={FolderKanban}
                accent="text-brand-200"
                iconTone="bg-brand-400/10"
                interactive
              />
            </Link>
            <button type="button" onClick={() => setDialog({ type: 'active' })} aria-haspopup="dialog" aria-label="نمایش همه‌ی پروژه‌های فعال" className="rounded-2xl text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/60 lg:col-span-2 xl:col-span-1">
              <StatCard
                label="پروژه‌های فعال"
                value={data.activeProjects.toLocaleString('fa-IR')}
                detail={`${data.archivedProjects.toLocaleString('fa-IR')} بایگانی‌شده · نمایش پروژه‌ها`}
                icon={BriefcaseBusiness}
                accent="text-emerald-300"
                iconTone="bg-emerald-400/10"
                interactive
              />
            </button>
            {latestProject && (
              <Link
                to={`/projects/${latestProject.id}`}
                aria-label={`باز کردن آخرین پروژه، ${latestProject.projectNumber}`}
                className="rounded-2xl text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/60 lg:col-span-2 xl:col-span-1"
              >
                <StatCard
                  label="آخرین پروژه"
                  value={latestProject.projectNumber}
                  detail={latestProject.projectName || latestProject.ownerName}
                  icon={Clock3}
                  accent="text-brand-200"
                  iconTone="bg-brand-400/10"
                  interactive
                />
              </Link>
            )}
            <div className="lg:col-span-3 xl:col-span-1">
              <StatCard
                label="خالص دریافتی"
                value={formatToman(data.netReceived)}
                detail={`${formatToman(data.totalReceived)} دریافتی − ${formatToman(data.totalRefunded)} استرداد − ${formatToman(data.stamperFeesPaid)} مهر`}
                icon={CircleDollarSign}
                accent="text-sky-300"
                iconTone="bg-sky-400/10"
              />
            </div>
            <div className="lg:col-span-3 xl:col-span-1">
              <StatCard
                label="مطالبات باز"
                value={formatToman(data.totalBalance)}
                detail="مانده‌ی قراردادها"
                icon={WalletCards}
                accent={data.totalBalance > 0 ? 'text-amber-300' : 'text-emerald-300'}
                iconTone={data.totalBalance > 0 ? 'bg-amber-400/10' : 'bg-emerald-400/10'}
              />
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(180px,auto)_minmax(240px,1fr)]" aria-label="برنامه‌ی امروز">
          <Card className="border-brand-300/10 bg-[radial-gradient(ellipse_at_top_right,rgba(52,211,153,0.07),transparent_58%),linear-gradient(180deg,rgba(20,27,40,0.82),rgba(10,13,20,0.88))] p-4 transition duration-200 hover:border-brand-300/20 animate-rise-in lg:col-start-1 lg:col-span-7 lg:row-start-1 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-brand-400/10 text-brand-300">
                  <Sparkles size={17} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xs font-bold text-neutral-100">پیشنهاد اقدام امروز</h2>
                    <span className="rounded-md bg-neutral-800/80 px-1.5 py-0.5 text-[9px] text-neutral-500">بر اساس وضعیت فعلی برنامه</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-brand-100">{todayFocus.title}</p>
                  <p className="mt-1 text-[10px] leading-5 text-neutral-400">{todayFocus.detail}</p>
                </div>
              </div>
              <Link
                to={todayFocus.to}
                className="flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-brand-300/20 bg-brand-300/[0.08] px-3 py-2 text-[10px] font-semibold text-brand-200 transition-colors hover:bg-brand-300/15"
              >
                {todayFocus.action}
                <ArrowLeft size={12} />
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-neutral-800 pt-2.5">
              <button type="button" aria-haspopup="dialog" onClick={() => setDialog({ type: 'overdue' })} className={`rounded-lg px-2.5 py-1.5 text-[10px] transition hover:brightness-125 ${overdueReminderCount > 0 ? 'bg-rose-400/10 text-rose-300' : 'bg-neutral-800/70 text-neutral-400'}`}>
                عقب‌افتاده: {overdueReminderCount.toLocaleString('fa-IR')}
                <span className="mr-1 text-[9px] opacity-70">· نمایش پروژه‌ها</span>
              </button>
              <button type="button" aria-haspopup="dialog" onClick={() => setDialog({ type: 'today' })} className={`rounded-lg px-2.5 py-1.5 text-[10px] transition hover:brightness-125 ${dueTodayCount > 0 ? 'bg-amber-400/10 text-amber-300' : 'bg-neutral-800/70 text-neutral-400'}`}>
                موعد امروز: {dueTodayCount.toLocaleString('fa-IR')}
                <span className="mr-1 text-[9px] opacity-70">· نمایش پروژه‌ها</span>
              </button>
              <button type="button" aria-haspopup="dialog" onClick={() => setDialog({ type: 'receivables' })} className="rounded-lg bg-neutral-800/70 px-2.5 py-1.5 text-[10px] text-neutral-300 transition hover:bg-neutral-700/70">
                مطالبات باز: {data.projectsWithBalanceCount.toLocaleString('fa-IR')} پروژه
                <span className="mr-1 text-[9px] opacity-70">· نمایش پروژه‌ها</span>
              </button>
            </div>
          </Card>

            <Card className="flex min-h-[220px] flex-col overflow-hidden p-0 transition duration-200 hover:border-neutral-700 animate-rise-in lg:col-start-1 lg:col-span-7 lg:row-start-2 lg:h-[300px] lg:min-h-0 lg:self-start">
              <WidgetHeader
                icon={BellRing}
                title="برنامه‌ی پیگیری"
                description="یادآورهای گذشته و پیش‌رو"
                tone="text-sky-300"
                action="همه‌ی یادآورها"
                onAction={() => navigate('/reminders')}
                badge={data.upcomingReminders.length}
              />
              {actionError && <p role="alert" className="mx-3 mt-2 rounded-lg bg-red-400/5 px-3 py-2 text-[10px] text-red-300">{actionError}</p>}
              {reminders.length === 0 ? (
                <EmptyState text="یادآوری برای نمایش ندارید." action="افزودن یادآور" onClick={() => navigate('/reminders')} />
              ) : (
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2">
                  {reminderGroups.map((group) => (
                    <section key={group.id} aria-label={`${group.label}، ${group.items.length} مورد`}>
                      <h3 className={`mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold ${
                        group.id === 'overdue' ? 'text-rose-300' : group.id === 'today' ? 'text-amber-300' : 'text-neutral-500'
                      }`}>
                        {group.label}
                        <span className="font-normal text-neutral-600">{group.items.length.toLocaleString('fa-IR')}</span>
                      </h3>
                      <ul className="divide-y divide-neutral-800/60">
                        {group.items.slice(0, 3).map(({ date, item }) => {
                          const overdue = date < todayIso
                          const to = item.projectId ? `/projects/${item.projectId}` : '/reminders'
                          const details = [item.dueTime, item.projectNumber ? `پرونده ${item.projectNumber}` : null].filter(Boolean)
                          return (
                            <li key={item.id} className="flex items-center gap-2 rounded-lg px-1.5 py-2 transition-colors hover:bg-neutral-800/45">
                              <Link to={to} className="flex min-w-0 flex-1 items-center justify-between gap-3">
                                <span className="min-w-0">
                                  <span className="block truncate text-xs font-medium text-neutral-200">{item.title}</span>
                                  <span className="mt-1 flex items-center gap-2 text-[10px] text-neutral-500">
                                    <span className="inline-flex items-center gap-1">
                                      <CalendarClock size={11} />
                                      {formatJalali(date)}
                                    </span>
                                    {details.map((detail) => <span key={detail}>{detail}</span>)}
                                  </span>
                                </span>
                                <span className={`flex-shrink-0 rounded-md px-2 py-1 text-[9px] font-medium ${
                                  overdue ? 'bg-rose-400/10 text-rose-300' : date === todayIso ? 'bg-amber-400/10 text-amber-300' : item.priority === 'high' ? 'bg-violet-400/10 text-violet-300' : 'bg-neutral-800 text-neutral-400'
                                }`}>
                                  {overdue ? 'عقب‌افتاده' : date === todayIso ? 'امروز' : item.priority === 'high' ? 'مهم' : 'پیش‌رو'}
                                </span>
                              </Link>
                              <button
                                type="button"
                                disabled={completingReminderId === item.id}
                                onClick={() => void completeReminder(item.id)}
                                aria-label={`علامت‌گذاری یادآور ${item.title} به‌عنوان انجام‌شده`}
                                title="انجام شد"
                                className="flex h-8 flex-shrink-0 items-center gap-1 rounded-lg px-2 text-[10px] font-medium text-emerald-300 transition-colors hover:bg-emerald-400/10 disabled:opacity-50"
                              >
                                <Check size={13} />
                                <span className="hidden sm:inline">{completingReminderId === item.id ? '...' : 'انجام شد'}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </Card>

            <Card className="flex min-h-[220px] flex-col overflow-hidden border-amber-300/10 bg-[radial-gradient(ellipse_at_top_right,rgba(251,191,36,0.06),transparent_58%),linear-gradient(180deg,rgba(20,27,40,0.78),rgba(10,13,20,0.86))] p-0 transition duration-200 hover:border-amber-300/20 animate-rise-in lg:col-start-8 lg:col-span-5 lg:row-start-1 lg:row-span-2 lg:h-[520px] lg:min-h-0 lg:self-start">
              <WidgetHeader
                icon={HandCoins}
                title="مطالبات به تفکیک ارجاع‌دهنده"
                description="جمع مانده و تعداد پروژه‌های هر ارجاع‌دهنده"
                tone="text-amber-300"
                badge={data.outstandingByReferrer.length}
              />
              {dashboardReferrers.length === 0 ? (
                <EmptyState text="مطالبه‌ی بازی برای ارجاع‌دهنده‌ها ثبت نشده است." />
              ) : (
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
                  {dashboardReferrers.map((referrer) => (
                    <article
                      key={referrer.referrerName}
                      className={`overflow-hidden rounded-xl border transition-colors ${
                        expandedReferrer === referrer.referrerName
                          ? 'border-amber-300/30 bg-amber-300/[0.07] shadow-inner shadow-amber-300/[0.04]'
                          : 'border-white/[0.06] bg-white/[0.02]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={expandedReferrer === referrer.referrerName}
                        onClick={() => setExpandedReferrer((current) =>
                          current === referrer.referrerName ? null : referrer.referrerName
                        )}
                        className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-right transition-colors ${
                          expandedReferrer === referrer.referrerName ? 'bg-amber-300/[0.09]' : 'hover:bg-amber-300/[0.04]'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-neutral-200">{referrer.referrerName}</span>
                          <span className="mt-1 block text-[10px] text-neutral-500">{referrer.projectCount.toLocaleString('fa-IR')} پروژه دارای مانده</span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-amber-200">{formatToman(referrer.balance)}</span>
                      </button>
                      {expandedReferrer === referrer.referrerName && (
                        <div className="max-h-52 space-y-1 overflow-y-auto overscroll-contain border-t border-amber-300/20 bg-amber-300/[0.035] p-2">
                          {[...referrer.projects]
                            .sort((left, right) => (right.createdAt ?? '').localeCompare(left.createdAt ?? ''))
                            .map((project) => (
                              <button
                                key={project.projectId}
                                type="button"
                                onClick={() => navigate(`/projects/${project.projectId}`)}
                                className="flex w-full items-center justify-between gap-3 rounded-lg border border-amber-200/[0.06] bg-neutral-950/30 px-2 py-2 text-right transition hover:border-amber-200/20 hover:bg-amber-300/[0.08]"
                              >
                                <span className="min-w-0">
                                  <span className="block truncate text-[10px] text-neutral-200">{project.projectName || project.ownerName}</span>
                                  <span className="mt-0.5 block text-[9px] text-neutral-500">پرونده‌ی {project.projectNumber}</span>
                                </span>
                                <span className="shrink-0 text-[10px] text-amber-200">{formatToman(project.balance)}</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </Card>
          </section>

          {dialog && (
            <DashboardDetailsDialog
              key={dialog.type}
              dialog={dialog}
              data={data}
              todayIso={todayIso}
              onClose={() => setDialog(null)}
              onOpenProject={(id) => {
                setDialog(null)
                navigate(`/projects/${id}`)
              }}
            />
          )}
        </>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
  iconTone,
  interactive = false
}: {
  label: string
  value: string
  detail: string
  icon: typeof FolderKanban
  accent: string
  iconTone: string
  interactive?: boolean
}): JSX.Element {
  return (
    <Card className={`relative h-full overflow-hidden p-3 transition duration-200 animate-rise-in sm:p-3.5 ${
      interactive ? 'hover:-translate-y-0.5 hover:border-neutral-700 hover:bg-neutral-900/80' : ''
    }`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium text-neutral-500 sm:text-[11px]">{label}</p>
          <p className={`mt-1 truncate text-sm font-bold tracking-tight sm:text-base ${accent}`}>{value}</p>
          <p className="mt-0.5 truncate text-[9px] text-neutral-600 sm:text-[10px]">{detail}</p>
        </div>
        <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${iconTone} ${accent}`}>
          <Icon size={16} />
        </span>
      </div>
    </Card>
  )
}

function DashboardDetailsDialog({
  dialog,
  data,
  todayIso,
  onClose,
  onOpenProject
}: {
  dialog: DashboardDialogState
  data: DashboardData
  todayIso: string
  onClose: () => void
  onOpenProject: (id: string) => void
}): JSX.Element {
  const title = dialog.type === 'active'
    ? 'پروژه‌های فعال'
    : dialog.type === 'overdue'
      ? 'پروژه‌های دارای یادآور عقب‌افتاده'
      : dialog.type === 'today'
        ? 'پروژه‌های دارای موعد امروز'
        : 'پروژه‌های دارای مطالبات باز'

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const reminderProjects = (() => {
    const selected = data.upcomingReminders.filter((reminder) =>
      dialog.type === 'overdue'
        ? reminder.dueDate < todayIso
        : dialog.type === 'today' && reminder.dueDate === todayIso
    )
    const groups = new Map<string, {
      id: string
      projectId: string | null
      projectNumber: string | null
      projectName: string
      createdAt: string
      reminders: ReminderRecord[]
    }>()
    for (const reminder of selected) {
      const id = reminder.projectId ?? `unassigned-${reminder.id}`
      const group = groups.get(id) ?? {
        id,
        projectId: reminder.projectId,
        projectNumber: reminder.projectNumber,
        projectName: reminder.projectName || reminder.ownerName || 'یادآور بدون پروژه',
        createdAt: reminder.projectCreatedAt || reminder.createdAt,
        reminders: []
      }
      group.reminders.push(reminder)
      groups.set(id, group)
    }
    return [...groups.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  })()

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 px-3 py-[6vh] backdrop-blur-md sm:px-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-details-title"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 shadow-2xl shadow-black/50 backdrop-blur-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 id="dashboard-details-title" className="text-sm font-bold text-neutral-100">{title}</h2>
            <p className="mt-1 text-[11px] text-neutral-500">
              {dialog.type === 'active'
                ? 'پروژه‌ها از جدیدترین به قدیمی‌ترین مرتب شده‌اند؛ وضعیت فعلی هر پروژه کنار آن آمده است.'
                : dialog.type === 'overdue' || dialog.type === 'today'
                  ? 'یادآورها بر اساس پروژه گروه‌بندی و از جدیدترین پروژه به قدیمی‌ترین مرتب شده‌اند.'
                  : 'پروژه‌ها بر اساس تاریخ ثبت، از جدید به قدیم مرتب شده‌اند.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="بستن پنجره" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-400 transition hover:bg-white/[0.08] hover:text-white">
            <X size={16} />
          </button>
        </header>
        <div className="max-h-[72vh] space-y-2 overflow-y-auto p-3 sm:p-4">
          {dialog.type === 'active' && (
            data.activeProjectItems.length ? data.activeProjectItems.map((project) => (
              <button key={project.id} type="button" onClick={() => onOpenProject(project.id)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3 text-right transition hover:border-emerald-300/20 hover:bg-emerald-300/[0.04]">
                <ProjectDialogName project={project} />
                <span className="shrink-0 rounded-lg bg-emerald-300/10 px-2 py-1 text-[10px] text-emerald-200">{project.statusName ?? 'بدون وضعیت'}</span>
              </button>
            )) : <EmptyState text="پروژه‌ی فعالی ثبت نشده است." />
          )}

          {(dialog.type === 'overdue' || dialog.type === 'today') && (
            reminderProjects.length ? reminderProjects.map((group) => (
              <article key={group.id} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-neutral-100">{group.projectName}</p>
                    <p className="mt-1 text-[10px] text-neutral-500">
                      {group.projectNumber ? `پرونده‌ی ${group.projectNumber} · ` : ''}
                      {group.projectId ? `ثبت پروژه: ${formatJalali(group.createdAt.slice(0, 10))}` : 'بدون پرونده'}
                    </p>
                  </div>
                  {group.projectId && <button type="button" onClick={() => onOpenProject(group.projectId!)} className="shrink-0 text-[10px] text-brand-200 hover:text-brand-100">باز کردن پرونده</button>}
                </div>
                <ul className="mt-2 space-y-1.5 border-t border-white/[0.06] pt-2">
                  {group.reminders.map((reminder) => (
                    <li key={reminder.id} className="flex items-center justify-between gap-3 text-[10px]">
                      <span className="truncate text-neutral-300">{reminder.title}</span>
                      <span className="shrink-0 text-neutral-500">{formatJalali(reminder.dueDate)}{reminder.dueTime ? ` · ${reminder.dueTime}` : ''}</span>
                    </li>
                  ))}
                </ul>
              </article>
            )) : <EmptyState text={dialog.type === 'overdue' ? 'یادآور عقب‌افتاده‌ای وجود ندارد.' : 'برای امروز یادآوری ثبت نشده است.'} />
          )}

          {dialog.type === 'receivables' && (
            data.projectsNeedingAttention.length ? [...data.projectsNeedingAttention]
              .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
              .map((project) => (
                <button key={project.id} type="button" onClick={() => onOpenProject(project.id)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3 text-right transition hover:border-amber-300/20 hover:bg-amber-300/[0.04]">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-neutral-100">{project.projectName || project.ownerName}</span>
                    <span className="mt-1 block text-[10px] text-neutral-500">پرونده‌ی {project.projectNumber} · ثبت {formatJalali(project.createdAt.slice(0, 10))}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-amber-200">{formatToman(project.balance)}</span>
                </button>
              )) : <EmptyState text="پروژه‌ی دارای مانده‌ای وجود ندارد." />
          )}

        </div>
      </section>
    </div>
  )
}

function ProjectDialogName({ project }: { project: RecentProjectItem }): JSX.Element {
  return (
    <span className="min-w-0">
      <span className="block truncate text-xs font-semibold text-neutral-100">{project.projectName || project.ownerName}</span>
      <span className="mt-1 block text-[10px] text-neutral-500">پرونده‌ی {project.projectNumber} · ثبت {formatJalali(project.createdAt.slice(0, 10))}</span>
    </span>
  )
}

function WidgetHeader({
  icon: Icon,
  title,
  description,
  tone,
  action,
  onAction,
  badge
}: {
  icon: typeof BellRing
  title: string
  description: string
  tone: string
  action?: string
  onAction?: () => void
  badge: number
}): JSX.Element {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-neutral-800/80 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-neutral-800/80 ${tone}`}>
          <Icon size={15} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-xs font-bold text-neutral-100">{title}</h2>
          <p className="mt-0.5 truncate text-[9px] text-neutral-600">{description}</p>
        </div>
        <span className="rounded-md bg-neutral-800 px-1.5 py-0.5 text-[9px] text-neutral-400">{badge.toLocaleString('fa-IR')}</span>
      </div>
      {action && onAction && (
        <button type="button" onClick={onAction} className="flex-shrink-0 text-[10px] font-medium text-neutral-500 transition-colors hover:text-emerald-300">
          {action}
        </button>
      )}
    </header>
  )
}

function EmptyState({ text, action, onClick }: { text: string; action?: string; onClick?: () => void }): JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-6 text-center">
      <p className="text-xs text-neutral-500">{text}</p>
      {action && onClick && (
        <button type="button" onClick={onClick} className="text-[10px] font-medium text-emerald-300 hover:text-emerald-200">
          {action}
        </button>
      )}
    </div>
  )
}
