import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { FinancialSummary, ProjectRecord, ReminderRecord, SettingItem } from '@renderer/env'
import { OverviewTab } from './OverviewTab'
import { StatusStageTab } from './StatusStageTab'
import { TimelineTab } from './TimelineTab'
import { NotesTab } from './NotesTab'
import { ChecklistTab } from './ChecklistTab'
import { ProjectAttachments } from './ProjectAttachments'
import { FinancialTab } from '@renderer/features/finance/FinancialTab'
import { ReminderManager } from '@renderer/features/reminders/ReminderManager'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'
import { Card } from '@renderer/shared/ui/Card'
import { MetricCard } from '@renderer/shared/ui/MetricCard'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { formatToman } from '@renderer/shared/format'
import type { LucideIcon } from 'lucide-react'
import {
  CircleDollarSign,
  BadgeCheck,
  ClipboardCheck,
  Clock3,
  Bell,
  FileText,
  Workflow,
  MapPin,
  Phone,
  Ruler,
  Layers3,
  Pencil,
  RotateCcw,
  Trash2
} from 'lucide-react'

const PROJECT_SECTIONS = [
  { id: 'overview', title: 'اطلاعات پروژه', description: 'مشخصات مالک، تماس و داده‌های فنی', icon: FileText },
  { id: 'status', title: 'وضعیت و مرحله', description: 'وضعیت جاری و پیشرفت کار', icon: Workflow },
  { id: 'finance', title: 'امور مالی', description: 'پرداخت‌ها، قرارداد و دستمزدها', icon: CircleDollarSign },
  { id: 'reminders', title: 'پیگیری‌ها', description: 'یادآورها و زمان‌های پیگیری', icon: Bell },
  { id: 'attachments', title: 'مدارک و فایل‌ها', description: 'پیوست‌های مرتبط با پرونده', icon: FileText },
  { id: 'checklist', title: 'کارهای اجرایی', description: 'چک‌لیست کارهای پرونده', icon: ClipboardCheck },
  { id: 'notes', title: 'یادداشت‌ها', description: 'یادداشت‌های داخلی', icon: FileText },
  { id: 'timeline', title: 'تاریخچه', description: 'رویدادها و تغییرات پرونده', icon: Clock3 }
] as const satisfies ReadonlyArray<{
  id: string
  title: string
  description: string
  icon: LucideIcon
}>

type ProjectSectionId = (typeof PROJECT_SECTIONS)[number]['id']

export function ProjectDetailPage(): JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [financial, setFinancial] = useState<FinancialSummary | null>(null)
  const [reminders, setReminders] = useState<ReminderRecord[]>([])
  const [statuses, setStatuses] = useState<SettingItem[]>([])
  const [stages, setStages] = useState<SettingItem[]>([])
  const [snapshotError, setSnapshotError] = useState<string | null>(null)
  const [financialSummaryError, setFinancialSummaryError] = useState<string | null>(null)
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [templateMessage, setTemplateMessage] = useState<string | null>(null)
  const [activeSection, setActiveSection] = useState<ProjectSectionId>('overview')
  const [quickReminderRequested, setQuickReminderRequested] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletingProject, setDeletingProject] = useState(false)
  const [updatingReceivableFollowUp, setUpdatingReceivableFollowUp] = useState(false)
  const [receivableFollowUpError, setReceivableFollowUpError] = useState<string | null>(null)

  const load = (): void => {
    if (!id) return
    window.api.getProject(id).then((res) => {
      if (res.ok && res.data) setProject(res.data)
      else setSnapshotError(res.error?.message ?? 'خطا در دریافت اطلاعات پروژه')
    })
    window.api.getFinancialSummary(id).then((res) => {
      if (res.ok && res.data) {
        setFinancial(res.data)
        setFinancialSummaryError(null)
      }
      else setSnapshotError(res.error?.message ?? 'خطا در دریافت خلاصه‌ی مالی')
    })
    window.api.listReminders(id).then((res) => {
      if (res.ok && res.data) setReminders(res.data.filter((reminder) => reminder.status === 'pending'))
      else setSnapshotError(res.error?.message ?? 'خطا در دریافت پیگیری‌های پروژه')
    })
    window.api.listSettings('status').then((res) => {
      if (res.ok && res.data) setStatuses(res.data)
      else setSnapshotError(res.error?.message ?? 'خطا در دریافت وضعیت پروژه‌ها')
    })
    window.api.listSettings('stage').then((res) => {
      if (res.ok && res.data) setStages(res.data)
      else setSnapshotError(res.error?.message ?? 'خطا در دریافت مراحل پروژه‌ها')
    })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const handleDelete = async (): Promise<void> => {
    if (!id || !project) return
    setDeletingProject(true)
    setDeleteError(null)
    try {
      const res = await window.api.deleteProject(id)
      if (res.ok) {
        navigate('/projects')
        return
      }
      setDeleteError(res.error?.message ?? 'حذف پروژه انجام نشد.')
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'حذف پروژه انجام نشد.')
    } finally {
      setDeletingProject(false)
    }
  }

  const handleReceivableFollowUpToggle = async (): Promise<void> => {
    if (!id || !project || !financial || financial.balance <= 0 || updatingReceivableFollowUp) return
    const paused = !project.receivableFollowUpPaused
    setUpdatingReceivableFollowUp(true)
    setReceivableFollowUpError(null)
    try {
      const result = await window.api.setProjectReceivableFollowUpPaused(id, paused)
      if (!result.ok) {
        setReceivableFollowUpError(result.error?.message ?? 'تغییر وضعیت پیگیری مطالبات ناموفق بود.')
        return
      }
      setProject({ ...project, receivableFollowUpPaused: paused })
    } catch (cause) {
      setReceivableFollowUpError(
        cause instanceof Error ? cause.message : 'تغییر وضعیت پیگیری مطالبات ناموفق بود.'
      )
    } finally {
      setUpdatingReceivableFollowUp(false)
    }
  }

  const handleSaveTemplate = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!project) return
    setTemplateError(null)
    try {
      const response = await window.api.createProjectTemplate({
        name: templateName,
        city: project.city ?? undefined,
        frameTypeId: project.frameTypeId ?? undefined,
        initialArea: project.initialArea ?? undefined,
        floorCount: project.floorCount ?? undefined
      })
      if (!response.ok) {
        setTemplateError(response.error?.message ?? 'ذخیره‌ی قالب ناموفق بود.')
        return
      }
      setTemplateMessage(`قالب «${templateName.trim()}» ذخیره شد.`)
      setTemplateName('')
      setTemplateDialogOpen(false)
    } catch (cause) {
      setTemplateError(cause instanceof Error ? cause.message : 'ذخیره‌ی قالب ناموفق بود.')
    }
  }

  const nextReminder = [...reminders].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  const openQuickPayment = (): void => {
    setActiveSection('finance')
    window.setTimeout(() => {
      document.getElementById('project-financial-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      window.dispatchEvent(new Event('manageos:quick-payment'))
    }, 80)
  }

  const openQuickReminder = (): void => {
    setQuickReminderRequested(true)
    setActiveSection('reminders')
    window.setTimeout(() => {
      document.getElementById('project-reminders-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      document.getElementById('project-reminder-title')?.focus()
      setQuickReminderRequested(false)
    }, 160)
  }

  if (!id) return <p className="text-sm text-neutral-500">پروژه نامعتبر است.</p>
  if (!project) return <p className="text-sm text-neutral-500">در حال بارگذاری...</p>

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium text-emerald-300">خلاصه‌ی پرونده</p>
          <h1 className="truncate text-2xl font-bold tracking-tight text-neutral-50">
            {project.projectName || project.ownerName}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-400">
            پرونده‌ی <span className="font-semibold text-emerald-300">{project.projectNumber}</span>
            {' · '}مالک: {project.ownerName}
          </p>
        </div>
        <div className="flex flex-shrink-0 gap-2">
          <Button variant="secondary" onClick={openQuickPayment}>
            <CircleDollarSign size={15} />
            ثبت پرداخت
          </Button>
          <Button variant="secondary" onClick={openQuickReminder}>
            <Bell size={15} />
            یادآور جدید
          </Button>
          <Link to={`/projects/${id}/edit`}>
            <Button variant="secondary"><Pencil size={14} />ویرایش پروژه</Button>
          </Link>
          <Button variant="danger" onClick={() => {
            setDeleteError(null)
            setDeleteDialogOpen(true)
          }}>
            حذف پروژه
          </Button>
        </div>
        {templateMessage && <p role="status" className="text-xs text-emerald-300">{templateMessage}</p>}
      </div>

      <Card className="relative overflow-hidden border-emerald-300/15 bg-gradient-to-br from-emerald-400/[0.045] via-neutral-900/80 to-neutral-950 p-4 sm:p-5">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-emerald-300/50 to-transparent" />
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-300/10 text-emerald-200">
              <CircleDollarSign size={17} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-neutral-100">خلاصه‌ی مالی پروژه</h2>
              <p className="mt-1 text-xs text-neutral-500">تخفیف مؤثر با افزایش پرداخت‌ها خودکار تعدیل می‌شود تا مانده‌ی قرارداد منفی نشود.</p>
            </div>
          </div>
          {financial && financial.balance > 0 && (
            <Button
              variant="secondary"
              onClick={() => void handleReceivableFollowUpToggle()}
              disabled={updatingReceivableFollowUp}
              title={project.receivableFollowUpPaused
                ? 'پروژه دوباره در محاسبه‌ی خواب پول و مطالبات باز قرار می‌گیرد.'
                : 'پروژه از خواب پول و فهرست مطالبات باز خارج می‌شود؛ مانده‌ی قرارداد حفظ خواهد شد.'}
            >
              {project.receivableFollowUpPaused ? <RotateCcw size={14} /> : <BadgeCheck size={14} />}
              {updatingReceivableFollowUp
                ? 'در حال ذخیره...'
                : project.receivableFollowUpPaused
                  ? 'ادامه پیگیری'
                  : 'بستن پیگیری مالی'}
            </Button>
          )}
        </div>
        {receivableFollowUpError && (
          <p role="alert" className="mb-3 text-xs text-red-300">{receivableFollowUpError}</p>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="برآورد قیمتی"
            value={financial ? formatToman(financial.estimateTotal) : '—'}
            accentClassName="text-sky-300"
          />
          <MetricCard
            label="تخفیف"
            value={financial ? formatToman(financial.discountTotal) : '—'}
            detail={financial
              ? financial.discountAdjustment > 0
                ? `ثبت اولیه ${formatToman(financial.recordedDiscountTotal)} · ${formatToman(financial.discountAdjustment)} تعدیل خودکار`
                : 'مبلغ محاسبه‌شده از رویدادهای تخفیف'
              : undefined}
            accentClassName="text-amber-300"
          />
          <MetricCard
            label="مبلغ قرارداد"
            value={financial ? formatToman(financial.contractAmount) : '—'}
            accentClassName="text-neutral-100"
          />
          <MetricCard
            label="مجموع دریافتی"
            value={financial ? formatToman(financial.totalPayments) : '—'}
            icon={CircleDollarSign}
            accentClassName="text-emerald-300"
          />
          <MetricCard
            label="مانده‌ی قرارداد"
            value={financial ? formatToman(financial.balance) : '—'}
            detail={financial?.balance === 0 ? 'تسویه شده' : 'باقی‌مانده برای دریافت'}
            accentClassName={financial && financial.balance > 0 ? 'text-amber-300' : 'text-neutral-100'}
          />
          <MetricCard
            label="سهم خالص دفتر"
            value={financial ? formatToman(financial.netOfficeShare) : '—'}
            detail="پس از کسر دستمزد مهر"
            accentClassName="text-sky-300"
          />
          <MetricCard
            label="کسر دستمزد مهر"
            value={financial ? formatToman(financial.stamperFeeTotal) : '—'}
            accentClassName="text-violet-300"
          />
        </div>
        {(financialSummaryError || snapshotError) && (
          <p role="alert" className="mt-3 text-xs text-red-300">
            {financialSummaryError ?? snapshotError}
          </p>
        )}
      </Card>

      <Card className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200">
            {statuses.find((status) => status.id === project.statusId)?.name ?? 'وضعیت نامشخص'}
          </span>
          <span className="rounded-lg border border-neutral-700 bg-neutral-800/70 px-3 py-1.5 text-xs text-neutral-300">
            {stages.find((stage) => stage.id === project.stageId)?.name ?? 'مرحله نامشخص'}
          </span>
          {project.city && (
            <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400">
              <MapPin size={13} />
              {project.city}
            </span>
          )}
          {project.phoneNumber && (
            <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400" dir="ltr">
              <Phone size={13} />
              {project.phoneNumber}
            </span>
          )}
          {project.initialArea != null && (
            <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400">
              <Ruler size={13} />
              {project.initialArea.toLocaleString('fa-IR')} مترمربع
            </span>
          )}
          {project.floorCount != null && (
            <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400">
              <Layers3 size={13} />
              {project.floorCount.toLocaleString('fa-IR')} طبقه
            </span>
          )}
          <span className="flex items-center gap-1.5 text-xs text-neutral-400">
            <Bell size={13} className="text-emerald-300" />
            {reminders.length.toLocaleString('fa-IR')} پیگیری باز
            {nextReminder && (
              <>
                {' · '}بعدی <DualDate date={nextReminder.dueDate} />
              </>
            )}
          </span>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="بخش‌های پرونده" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          {PROJECT_SECTIONS.map((section, index) => {
            const Icon = section.icon
            const selected = activeSection === section.id
            return (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="project-section-panel"
                onClick={() => setActiveSection(section.id)}
                className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 ${
                  selected
                    ? 'border-brand-400/35 bg-brand-400/[0.08]'
                    : 'border-neutral-800/80 bg-neutral-900/45 hover:border-neutral-700 hover:bg-neutral-900'
                }`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  selected ? 'bg-brand-400/15 text-brand-200' : 'bg-neutral-800/80 text-neutral-400'
                }`}>
                  <Icon size={15} />
                </span>
                <span className="min-w-0">
                  <span className={`block truncate text-xs font-semibold ${selected ? 'text-neutral-100' : 'text-neutral-300'}`}>
                    {section.title}
                  </span>
                  <span className="mt-0.5 hidden truncate text-[10px] text-neutral-500 sm:block">{section.description}</span>
                </span>
                <span className="ms-auto hidden text-[10px] text-neutral-600 lg:block">{(index + 1).toLocaleString('fa-IR')}</span>
              </button>
            )
          })}
        </nav>

        <section
          id="project-section-panel"
          role="tabpanel"
          className={activeSection === 'finance' ? 'scroll-mt-4' : ''}
        >
          <div className="mb-3 flex items-center gap-3 rounded-xl border border-neutral-800/80 bg-neutral-900/45 px-4 py-3">
            {(() => {
              const section = PROJECT_SECTIONS.find((item) => item.id === activeSection)!
              const Icon = section.icon
              return (
                <>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-400/10 text-brand-200">
                    <Icon size={16} />
                  </span>
                  <div>
                    <p className="text-[10px] font-medium text-brand-200">بخش {(PROJECT_SECTIONS.findIndex((item) => item.id === activeSection) + 1).toLocaleString('fa-IR')} از {PROJECT_SECTIONS.length.toLocaleString('fa-IR')}</p>
                    <h2 className="mt-0.5 text-sm font-semibold text-neutral-100">{section.title}</h2>
                    <p className="mt-0.5 text-[11px] text-neutral-500">{section.description}</p>
                  </div>
                </>
              )
            })()}
          </div>
          {activeSection === 'overview' && (
            <OverviewTab
              project={project}
              onProjectUpdated={load}
              onSaveAsTemplate={() => {
                setTemplateError(null)
                setTemplateDialogOpen(true)
              }}
            />
          )}
          {activeSection === 'status' && <StatusStageTab project={project} onUpdated={load} />}
          {activeSection === 'finance' && (
            <div id="project-financial-section" className="scroll-mt-4">
              <FinancialTab
                project={project}
                onSummaryChange={(summary) => {
                  setFinancial(summary)
                  setFinancialSummaryError(null)
                }}
              />
            </div>
          )}
          {activeSection === 'reminders' && (
            <div id="project-reminders-section" className="scroll-mt-4">
              <ReminderManager projectId={project.id} openCreateOnMount={quickReminderRequested} />
            </div>
          )}
          {activeSection === 'attachments' && <ProjectAttachments projectId={project.id} />}
          {activeSection === 'checklist' && <ChecklistTab projectId={project.id} />}
          {activeSection === 'notes' && <NotesTab projectId={project.id} />}
          {activeSection === 'timeline' && <TimelineTab projectId={project.id} />}
        </section>
      </div>
      {templateDialogOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setTemplateDialogOpen(false)
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-template-dialog-title"
            onSubmit={(event) => void handleSaveTemplate(event)}
            className="w-full max-w-md space-y-4 rounded-2xl border border-neutral-700 bg-neutral-950 p-5 shadow-2xl"
          >
            <div>
              <h2 id="project-template-dialog-title" className="text-base font-semibold text-neutral-100">ذخیره‌ی مشخصات به‌عنوان قالب</h2>
              <p className="mt-1 text-xs leading-5 text-neutral-500">فقط شهر، نوع اسکلت، متراژ و تعداد طبقات ذخیره می‌شود؛ اطلاعات مالک و شناسه‌های پرونده در قالب قرار نمی‌گیرند.</p>
            </div>
            <div>
              <label htmlFor="project-template-name" className="mb-1 block text-xs text-neutral-400">نام قالب</label>
              <Input
                id="project-template-name"
                value={templateName}
                onChange={(event) => setTemplateName(event.target.value)}
                maxLength={100}
                autoFocus
                required
                placeholder="مثلاً ساختمان مسکونی شهری"
              />
            </div>
            {templateError && <p role="alert" className="text-xs text-red-300">{templateError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setTemplateDialogOpen(false)}>انصراف</Button>
              <Button type="submit" disabled={!templateName.trim()}>ذخیره قالب</Button>
            </div>
          </form>
        </div>
      )}
      {deleteDialogOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingProject) setDeleteDialogOpen(false)
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
            className="w-full max-w-md rounded-2xl border border-rose-300/20 bg-[#11151e] p-5 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-400/10 text-rose-300">
                <Trash2 size={17} />
              </span>
              <div>
                <h2 id="delete-project-title" className="text-sm font-semibold text-neutral-100">حذف پرونده؟</h2>
                <p className="mt-1 text-xs leading-6 text-neutral-400">
                  «{project.projectName || project.ownerName}» از فهرست فعال خارج می‌شود و بعداً قابل بازیابی است.
                </p>
              </div>
            </div>
            {deleteError && <p role="alert" className="mt-3 rounded-lg border border-rose-300/15 bg-rose-300/[0.06] px-3 py-2 text-xs text-rose-200">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={deletingProject} onClick={() => setDeleteDialogOpen(false)}>
                انصراف
              </Button>
              <Button type="button" variant="danger" disabled={deletingProject} onClick={() => void handleDelete()}>
                {deletingProject ? 'در حال حذف...' : 'حذف پرونده'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
