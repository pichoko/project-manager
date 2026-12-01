import { useEffect, useState } from 'react'
import { AlertCircle, ArchiveRestore, ArrowLeft, CalendarDays, Columns3, FolderPlus, GripVertical, LayoutGrid, List, RotateCcw, Search, Trash2 } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import { InlineQuestion } from '@renderer/shared/ui/InlineQuestion'
import type { ProjectRecord, SettingItem } from '@renderer/env'
import { ProjectsCalendar } from './ProjectsCalendar'
import { ProjectCsvImport } from './ProjectCsvImport'

type ProjectView = 'table' | 'board' | 'calendar'
type ProjectOrder = 'default' | 'oldest' | 'newest'
type OptionalProjectColumn = 'ownerName' | 'projectName' | 'city' | 'initialArea' | 'status' | 'description'
type RowDensity = 'comfortable' | 'compact'
type UndoableField = 'statusId' | 'stageId'

const OPTIONAL_PROJECT_COLUMNS: Array<{ id: OptionalProjectColumn; label: string }> = [
  { id: 'ownerName', label: 'مالک' },
  { id: 'projectName', label: 'کسر سهمیه‌کننده' },
  { id: 'city', label: 'شهر' },
  { id: 'initialArea', label: 'متراژ' },
  { id: 'status', label: 'وضعیت' },
  { id: 'description', label: 'توضیحات' }
]
const DEFAULT_PROJECT_COLUMNS: OptionalProjectColumn[] = OPTIONAL_PROJECT_COLUMNS.map((column) => column.id)
const COMPACT_PROJECT_COLUMNS: OptionalProjectColumn[] = ['ownerName', 'projectName', 'initialArea']

function savedProjectColumns(): OptionalProjectColumn[] {
  try {
    const stored = JSON.parse(localStorage.getItem('manageOS.projects.columns') ?? 'null') as unknown
    if (!Array.isArray(stored)) {
      localStorage.setItem('manageOS.projects.columns-version', '3')
      return DEFAULT_PROJECT_COLUMNS
    }
    const columns = [...new Set(stored.filter((id): id is OptionalProjectColumn =>
      OPTIONAL_PROJECT_COLUMNS.some((column) => column.id === id)
    ))]
    if (localStorage.getItem('manageOS.projects.columns-version') !== '3') {
      if (!columns.includes('description')) columns.push('description')
      localStorage.setItem('manageOS.projects.columns-version', '3')
    }
    return columns
  } catch {
    return DEFAULT_PROJECT_COLUMNS
  }
}
interface UndoableChange {
  projectId: string
  projectLabel: string
  field: UndoableField
  previousId: string
}

function savedView(): ProjectView {
  const value = localStorage.getItem('manageOS.projects.view')
  return value === 'board' || value === 'calendar' ? value : 'table'
}

interface ProjectListProps {
  onCreateNew: () => void
  onOpenProject: (id: string) => void
}

export function ProjectList({ onCreateNew, onOpenProject }: ProjectListProps): JSX.Element {
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [search, setSearch] = useState(() => localStorage.getItem('manageOS.projects.search') ?? '')
  const [statusFilter, setStatusFilter] = useState(() => localStorage.getItem('manageOS.projects.status') ?? '')
  const [needsAttention, setNeedsAttention] = useState(() => localStorage.getItem('manageOS.projects.attention') === 'true')
  const [attentionProjectIds, setAttentionProjectIds] = useState<Set<string> | null>(null)
  const [attentionLoading, setAttentionLoading] = useState(false)
  const [showDeleted, setShowDeleted] = useState(false)
  const [purgingArchive, setPurgingArchive] = useState(false)
  const [purgingProjectId, setPurgingProjectId] = useState<string | null>(null)
  const [confirmPurgeArchive, setConfirmPurgeArchive] = useState(false)
  const [confirmPurgeProjectId, setConfirmPurgeProjectId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<ProjectView>(savedView)
  const [projectOrder, setProjectOrder] = useState<ProjectOrder>(() => {
    const savedOrder = localStorage.getItem('manageOS.projects.order')
    return savedOrder === 'oldest' || savedOrder === 'newest' ? savedOrder : 'default'
  })
  const [visibleColumns, setVisibleColumns] = useState<OptionalProjectColumn[]>(savedProjectColumns)
  const [rowDensity, setRowDensity] = useState<RowDensity>(() =>
    localStorage.getItem('manageOS.projects.row-density') === 'compact' ? 'compact' : 'comfortable'
  )
  const [columnPickerOpen, setColumnPickerOpen] = useState(false)
  const [groupBy, setGroupBy] = useState<'status' | 'stage'>(() =>
    localStorage.getItem('manageOS.projects.groupBy') === 'stage' ? 'stage' : 'status'
  )
  const [statuses, setStatuses] = useState<SettingItem[]>([])
  const [stages, setStages] = useState<SettingItem[]>([])
  const [movingProjectId, setMovingProjectId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null)
  const [refreshCounter, setRefreshCounter] = useState(0)
  const [undoableChange, setUndoableChange] = useState<UndoableChange | null>(null)

  useEffect(() => {
    localStorage.setItem('manageOS.projects.search', search)
  }, [search])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.status', statusFilter)
  }, [statusFilter])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.attention', String(needsAttention))
  }, [needsAttention])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.view', view)
  }, [view])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.order', projectOrder)
  }, [projectOrder])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.columns', JSON.stringify(visibleColumns))
  }, [visibleColumns])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.row-density', rowDensity)
  }, [rowDensity])
  useEffect(() => {
    localStorage.setItem('manageOS.projects.groupBy', groupBy)
  }, [groupBy])
  useEffect(() => {
    if (!undoableChange) return
    const timer = setTimeout(() => setUndoableChange(null), 8000)
    return () => clearTimeout(timer)
  }, [undoableChange])

  const load = (): void => {
    setLoading(true)
    const q = search.trim()
    const request = showDeleted
      ? window.api.listDeletedProjects()
      : q
        ? window.api.searchProjects(q)
        : window.api.listProjects()
    request.then((res) => {
      if (res.ok && res.data) setProjects(res.data)
      else setError(res.error?.message ?? 'بارگذاری پروژه‌ها ناموفق بود.')
      setLoading(false)
    }).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'بارگذاری پروژه‌ها ناموفق بود.')
      setLoading(false)
    })
  }

  useEffect(() => {
    const timer = setTimeout(load, 150)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, showDeleted, refreshCounter])

  useEffect(() => {
    let active = true
    Promise.all([window.api.listSettings('status'), window.api.listSettings('stage')]).then(
      ([statusResponse, stageResponse]) => {
        if (!active) return
        if (statusResponse.ok && statusResponse.data) {
          const availableStatuses = statusResponse.data
          setStatuses(availableStatuses)
          setStatusFilter((selected) =>
            selected && availableStatuses.some((status) => status.id === selected) ? selected : ''
          )
        }
        else setError(statusResponse.error?.message ?? 'بارگذاری وضعیت‌های پروژه ناموفق بود.')
        if (stageResponse.ok && stageResponse.data) setStages(stageResponse.data)
        else setError(stageResponse.error?.message ?? 'بارگذاری مرحله‌های پروژه ناموفق بود.')
      }
    ).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'بارگذاری تنظیمات پروژه ناموفق بود.')
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!needsAttention) {
      setAttentionProjectIds(null)
      return
    }
    let active = true
    setAttentionLoading(true)
    Promise.all([window.api.getProjectFinancialReport(), window.api.listReminders()]).then(([financialResponse, reminderResponse]) => {
      if (!active) return
      if (financialResponse.ok && financialResponse.data && reminderResponse.ok && reminderResponse.data) {
        setAttentionProjectIds(new Set([
          ...financialResponse.data
            .filter((project) => project.balance > 0)
            .map((project) => project.projectId),
          ...reminderResponse.data
            .filter((reminder) => reminder.status === 'pending')
            .map((reminder) => reminder.projectId)
            .filter((id): id is string => Boolean(id))
        ]))
      } else {
        setError(financialResponse.error?.message ?? reminderResponse.error?.message ?? 'بارگذاری پروژه‌های نیازمند پیگیری ناموفق بود.')
        setNeedsAttention(false)
      }
      setAttentionLoading(false)
    }).catch((cause: unknown) => {
      if (!active) return
      setError(cause instanceof Error ? cause.message : 'بارگذاری پروژه‌های نیازمند پیگیری ناموفق بود.')
      setNeedsAttention(false)
      setAttentionLoading(false)
    })
    return () => {
      active = false
    }
  }, [needsAttention])

  const orderedProjects = projectOrder === 'default'
    ? projects
    : [...projects].sort((left, right) => {
        const order = left.createdAt.localeCompare(right.createdAt)
        return projectOrder === 'oldest' ? order : -order
      })
  const visibleProjects = showDeleted
    ? orderedProjects
    : orderedProjects.filter((project) =>
        (!statusFilter || project.statusId === statusFilter) &&
        (!needsAttention || attentionProjectIds?.has(project.id) === true)
      )

  const handleRestore = async (id: string): Promise<void> => {
    try {
      const response = await window.api.restoreProject(id)
      if (!response.ok) {
        setError(response.error?.message ?? 'بازگردانی پروژه ناموفق بود.')
        return
      }
      load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازگردانی پروژه ناموفق بود.')
    }
  }

  const handlePurgeArchive = async (): Promise<void> => {
    setPurgingArchive(true)
    setConfirmPurgeArchive(false)
    setError(null)
    try {
      const response = await window.api.purgeArchivedProjects()
      if (!response.ok) {
        setError(response.error?.message ?? 'پاک‌سازی بایگانی ناموفق بود.')
        return
      }
      setProjects([])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'پاک‌سازی بایگانی ناموفق بود.')
    } finally {
      setPurgingArchive(false)
    }
  }

  const handlePurgeProject = async (project: ProjectRecord): Promise<void> => {
    setPurgingProjectId(project.id)
    setConfirmPurgeProjectId(null)
    setError(null)
    try {
      const response = await window.api.purgeArchivedProject(project.id)
      if (!response.ok) {
        setError(response.error?.message ?? 'حذف دائمی پروژه ناموفق بود.')
        return
      }
      setProjects((current) => current.filter((item) => item.id !== project.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حذف دائمی پروژه ناموفق بود.')
    } finally {
      setPurgingProjectId(null)
    }
  }

  const moveProject = async (project: ProjectRecord, targetId: string): Promise<void> => {
    const field = groupBy === 'status' ? 'statusId' : 'stageId'
    if (!targetId || project[field] === targetId || movingProjectId) return
    setMovingProjectId(project.id)
    setError(null)
    try {
      const response = await window.api.changeProjectStatusStage(project.id, {
        [field]: targetId,
        reason: groupBy === 'status' ? 'تغییر وضعیت از نمای کانبان' : 'تغییر مرحله از نمای کانبان'
      })
      if (!response.ok) {
        setError(response.error?.message ?? 'تغییر وضعیت پروژه انجام نشد.')
        return
      }
      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? { ...item, [field]: targetId } : item
        )
      )
      setUndoableChange({
        projectId: project.id,
        projectLabel: project.projectNumber,
        field,
        previousId: project[field],
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تغییر وضعیت پروژه انجام نشد.')
    } finally {
      setMovingProjectId(null)
      setDraggedProjectId(null)
    }
  }

  const changeProjectStatus = async (project: ProjectRecord, statusId: string): Promise<void> => {
    if (!statusId || project.statusId === statusId || movingProjectId) return
    setMovingProjectId(project.id)
    setError(null)
    try {
      const response = await window.api.changeProjectStatusStage(project.id, {
        statusId,
        reason: 'تغییر سریع وضعیت از فهرست پروژه‌ها'
      })
      if (!response.ok) {
        setError(response.error?.message ?? 'تغییر وضعیت پروژه انجام نشد.')
        return
      }
      setProjects((current) =>
        current.map((item) => item.id === project.id ? { ...item, statusId } : item)
      )
      setUndoableChange({
        projectId: project.id,
        projectLabel: project.projectNumber,
        field: 'statusId',
        previousId: project.statusId,
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تغییر وضعیت پروژه انجام نشد.')
    } finally {
      setMovingProjectId(null)
    }
  }

  const undoLastChange = async (): Promise<void> => {
    if (!undoableChange || movingProjectId) return
    const change = undoableChange
    setMovingProjectId(change.projectId)
    setError(null)
    try {
      const response = await window.api.changeProjectStatusStage(change.projectId, {
        [change.field]: change.previousId,
        reason: 'واگرد تغییر از فهرست پروژه‌ها'
      })
      if (!response.ok) {
        setError(response.error?.message ?? 'بازگردانی تغییر انجام نشد.')
        return
      }
      setProjects((current) => current.map((item) =>
        item.id === change.projectId ? { ...item, [change.field]: change.previousId } : item
      ))
      setUndoableChange(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازگردانی تغییر انجام نشد.')
    } finally {
      setMovingProjectId(null)
    }
  }

  const categories = groupBy === 'status' ? statuses : stages
  const categoryIdField = groupBy === 'status' ? 'statusId' : 'stageId'
  const boardCategories: Pick<SettingItem, 'id' | 'name'>[] = [
    ...categories,
    ...Array.from(
      new Set(
        visibleProjects
          .map((project) => project[categoryIdField])
          .filter((id) => !categories.some((category) => category.id === id))
      )
    ).map((id) => ({
      id,
      name: groupBy === 'status' ? 'وضعیت غیرفعال' : 'مرحله‌ی غیرفعال'
    }))
  ]
  const tableColumns = rowDensity === 'compact' && !showDeleted ? COMPACT_PROJECT_COLUMNS : visibleColumns
  const pendingPurgeProject = confirmPurgeProjectId
    ? projects.find((project) => project.id === confirmPurgeProjectId)
    : undefined

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-50">پروژه‌ها</h1>
          <p className="mt-1 text-xs text-neutral-500">جستجو کنید، وضعیت را تغییر دهید یا وارد پرونده شوید.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ProjectCsvImport onImported={() => setRefreshCounter((value) => value + 1)} />
          <Button onClick={onCreateNew}>
            <FolderPlus size={16} />
            پروژه‌ی جدید
          </Button>
        </div>
      </div>

      <CollapsibleSection
        title={showDeleted ? 'پروژه‌های بایگانی‌شده' : 'فهرست پروژه‌ها'}
        badge={visibleProjects.length.toLocaleString('fa-IR')}
        icon={FolderPlus}
        defaultOpen
        guide="با جستجو، شماره‌ی پرونده، نام مالک و توضیحات را پیدا کنید. جدول شامل توضیحات پرونده است؛ حالت فشرده فقط شماره، مالک، کسر سهمیه‌کننده و متراژ را نشان می‌دهد. کانبان هر ستون را جداگانه اسکرول می‌کند و تقویم پروژه‌ها را بر اساس تاریخ آخرین تغییر وضعیت (یا تاریخ ثبت برای پروژه‌های بدون سابقه) مرتب می‌کند."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در نام، شماره پرونده، توضیحات..."
                className="pr-10"
                disabled={showDeleted}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!showDeleted && (
                <select
                  aria-label="فیلتر بر اساس وضعیت پروژه"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="h-10 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-xs text-neutral-300 outline-none focus:border-brand-400/50"
                >
                  <option value="">همه‌ی وضعیت‌ها</option>
                  {statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}
                </select>
              )}
              <select
                aria-label="ترتیب پروژه‌ها"
                value={projectOrder}
                onChange={(event) => setProjectOrder(event.target.value as ProjectOrder)}
                className="h-10 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-xs text-neutral-300 outline-none focus:border-brand-400/50"
              >
                <option value="default">ترتیب پیش‌فرض فعلی</option>
                <option value="oldest">قدیمی به جدید</option>
                <option value="newest">جدید به قدیم</option>
              </select>
              {!showDeleted && view === 'table' && (
                <>
                  <div className="relative">
                    <Button
                      type="button"
                      variant={columnPickerOpen ? 'primary' : 'secondary'}
                      aria-expanded={columnPickerOpen}
                      aria-haspopup="true"
                      onClick={() => setColumnPickerOpen((open) => !open)}
                    >
                      <Columns3 size={14} />
                      ستون‌ها
                    </Button>
                    {columnPickerOpen && (
                      <div role="group" aria-label="ستون‌های جدول پروژه‌ها" className="absolute right-0 z-30 mt-2 w-52 rounded-lg border border-neutral-700 bg-neutral-950 p-3 shadow-xl shadow-black/40">
                        <p className="mb-2 text-[11px] font-semibold text-neutral-300">نمایش ستون‌ها</p>
                        <div className="space-y-2">
                          {OPTIONAL_PROJECT_COLUMNS.map((column) => (
                            <label key={column.id} className="flex cursor-pointer items-center gap-2 text-xs text-neutral-300">
                              <input
                                type="checkbox"
                                checked={visibleColumns.includes(column.id)}
                                onChange={() => setVisibleColumns((current) =>
                                  current.includes(column.id)
                                    ? current.filter((item) => item !== column.id)
                                    : [...current, column.id]
                                )}
                                className="accent-neutral-200"
                              />
                              {column.label}
                            </label>
                          ))}
                        </div>
                        <p className="mt-2 border-t border-neutral-800 pt-2 text-[10px] text-neutral-600">شماره‌ی پرونده همیشه نمایش داده می‌شود.</p>
                      </div>
                    )}
                  </div>
                  <div role="group" aria-label="تراکم ردیف‌های جدول" className="flex rounded-lg border border-neutral-800 bg-neutral-950/60 p-1">
                    {(['comfortable', 'compact'] as const).map((density) => (
                      <button
                        key={density}
                        type="button"
                        onClick={() => setRowDensity(density)}
                        aria-pressed={rowDensity === density}
                        className={`rounded-md px-2.5 py-1.5 text-[11px] transition-colors ${
                          rowDensity === density ? 'bg-neutral-800 text-neutral-100' : 'text-neutral-500 hover:text-neutral-200'
                        }`}
                      >
                        {density === 'compact' ? 'فشرده' : 'راحت'}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {!showDeleted && (
                <Button
                  type="button"
                  variant={needsAttention ? 'primary' : 'secondary'}
                  onClick={() => setNeedsAttention((current) => !current)}
                  disabled={attentionLoading}
                  aria-pressed={needsAttention}
                  title="پروژه‌های دارای مانده یا یادآور باز"
                >
                  <AlertCircle size={14} />
                  {attentionLoading ? 'در حال بررسی...' : 'نیازمند پیگیری'}
                </Button>
              )}
              {!showDeleted && (
                <div className="flex rounded-xl border border-neutral-800 bg-neutral-950/50 p-1">
                  <button
                    type="button"
                    onClick={() => setView('table')}
                    aria-pressed={view === 'table'}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                      view === 'table' ? 'bg-neutral-800 text-neutral-100' : 'text-neutral-500 hover:text-neutral-200'
                    }`}
                  >
                    <List size={14} />
                    جدول
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('board')}
                    aria-pressed={view === 'board'}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                      view === 'board' ? 'bg-brand-500/15 text-brand-200' : 'text-neutral-500 hover:text-neutral-200'
                    }`}
                  >
                    <LayoutGrid size={14} />
                    کانبان
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('calendar')}
                    aria-pressed={view === 'calendar'}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                      view === 'calendar' ? 'bg-sky-500/15 text-sky-200' : 'text-neutral-500 hover:text-neutral-200'
                    }`}
                  >
                    <CalendarDays size={14} />
                    تقویم
                  </button>
                </div>
              )}
              {undoableChange && (
                <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-400/20 bg-brand-400/[0.07] px-3 py-2 text-xs text-neutral-200">
                  <span>تغییر پروژه‌ی {undoableChange.projectLabel} ثبت شد.</span>
                  <button type="button" onClick={() => void undoLastChange()} disabled={movingProjectId !== null} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-brand-200 hover:bg-brand-400/10 disabled:opacity-50">
                    <RotateCcw size={13} />
                    واگرد
                  </button>
                </div>
              )}
              <Button
                variant="secondary"
                onClick={() => setShowDeleted((v) => !v)}
                className={showDeleted ? 'border-amber-500/30 text-amber-200' : ''}
              >
                {showDeleted ? <ArrowLeft size={15} /> : <Trash2 size={15} />}
                {showDeleted ? 'بازگشت به پروژه‌ها' : 'بایگانی'}
              </Button>
              {showDeleted && projects.length > 0 && (
                <Button variant="danger" onClick={() => {
                  setConfirmPurgeArchive(true)
                  setConfirmPurgeProjectId(null)
                }} disabled={purgingArchive}>
                  <Trash2 size={15} />
                  {purgingArchive ? 'در حال پاک‌سازی...' : 'پاک کردن بایگانی'}
                </Button>
              )}
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {confirmPurgeArchive && (
            <InlineQuestion
              title="پاک‌کردن دائمی بایگانی؟"
              description={`تمام ${projects.length.toLocaleString('fa-IR')} پروژه‌ی بایگانی‌شده و اطلاعات وابسته، از جمله پیوست‌ها، برای همیشه حذف می‌شوند. این کار قابل بازگشت نیست.`}
              tone="red"
            >
              <Button type="button" variant="danger" onClick={() => void handlePurgeArchive()} disabled={purgingArchive}>
                {purgingArchive ? 'در حال پاک‌سازی...' : 'تأیید حذف دائمی'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setConfirmPurgeArchive(false)} disabled={purgingArchive}>
                انصراف
              </Button>
            </InlineQuestion>
          )}
          {pendingPurgeProject && (
            <InlineQuestion
              title="حذف دائمی پرونده؟"
              description={`پرونده‌ی ${pendingPurgeProject.projectNumber} و تمام اطلاعات وابسته، از جمله پرداخت‌ها، یادداشت‌ها و پیوست‌ها، برای همیشه حذف می‌شود. این کار قابل بازگشت نیست.`}
              tone="red"
            >
              <Button type="button" variant="danger" onClick={() => void handlePurgeProject(pendingPurgeProject)} disabled={purgingProjectId !== null}>
                {purgingProjectId === pendingPurgeProject.id ? 'در حال حذف...' : 'تأیید حذف دائمی'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setConfirmPurgeProjectId(null)} disabled={purgingProjectId !== null}>
                انصراف
              </Button>
            </InlineQuestion>
          )}

          {loading || attentionLoading ? (
            <p className="py-8 text-center text-sm text-neutral-500">در حال بارگذاری...</p>
        ) : visibleProjects.length === 0 ? (
          <div className="py-10 text-center">
            <p className="mb-3 text-sm text-neutral-500">
              {showDeleted
                ? 'هیچ پروژه‌ی حذف‌شده‌ای وجود نداره.'
                : search.trim() || statusFilter
                  ? 'نتیجه‌ای یافت نشد.'
                  : 'هنوز پروژه‌ای ثبت نشده.'}
            </p>
            {!showDeleted && !search.trim() && (
              <Button onClick={onCreateNew}>
                <FolderPlus size={16} />
                ثبت اولین پروژه
              </Button>
            )}
          </div>
        ) : view === 'calendar' && !showDeleted ? (
          <ProjectsCalendar
            projects={visibleProjects}
            archivedStatusId={statuses.find((status) => status.name === 'آرشیو')?.id}
            onOpenProject={onOpenProject}
          />
        ) : view === 'board' && !showDeleted ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-neutral-500">
                کارت پروژه را به ستون دلخواه بکشید؛ تغییرات در تاریخچه‌ی پروژه ثبت می‌شود.
              </p>
              <div className="flex items-center gap-1 rounded-xl border border-neutral-800 bg-neutral-950/50 p-1">
                {(['status', 'stage'] as const).map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setGroupBy(group)}
                    aria-pressed={groupBy === group}
                    className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${
                      groupBy === group ? 'bg-neutral-800 text-neutral-100' : 'text-neutral-500 hover:text-neutral-200'
                    }`}
                  >
                    {group === 'status' ? 'گروه‌بندی بر اساس وضعیت' : 'گروه‌بندی بر اساس مرحله'}
                  </button>
                ))}
              </div>
            </div>
            {boardCategories.length === 0 ? (
              <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-5 text-center text-sm text-amber-200">
                برای نمایش کانبان، ابتدا وضعیت و مرحله‌های پروژه را در تنظیمات تعریف کنید.
              </p>
            ) : (
              <div className="flex items-start gap-2 overflow-x-auto overflow-y-hidden pb-2">
                {boardCategories.map((category) => {
                  const groupedProjects = visibleProjects.filter((project) => project[categoryIdField] === category.id)
                  return (
                    <section
                      key={category.id}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault()
                        const project = visibleProjects.find((item) => item.id === draggedProjectId)
                        if (project) void moveProject(project, category.id)
                      }}
                      className="flex h-[min(58vh,500px)] min-h-[280px] w-[min(240px,78vw)] flex-shrink-0 flex-col rounded-xl border border-neutral-800 bg-neutral-950/40 p-2"
                      aria-label={`${category.name}، ${groupedProjects.length} پروژه`}
                    >
                      <header className="mb-1.5 flex flex-shrink-0 items-center justify-between gap-2 px-1">
                        <h3 className="truncate text-xs font-semibold text-neutral-100">{category.name}</h3>
                        <span className="rounded-md bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-400">
                          {groupedProjects.length.toLocaleString('fa-IR')}
                        </span>
                      </header>
                      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain rounded-lg pr-1">
                        {groupedProjects.map((project) => (
                          <article
                            key={project.id}
                            draggable={movingProjectId !== project.id}
                            onDragStart={() => setDraggedProjectId(project.id)}
                            onDragEnd={() => setDraggedProjectId(null)}
                            className={`group rounded-md border border-neutral-800 bg-neutral-900/80 p-1.5 transition-colors hover:border-brand-400/30 ${
                              movingProjectId === project.id ? 'opacity-50' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenProject(project.id)}
                                className="min-w-0 text-right"
                              >
                                <span className="block truncate text-xs font-semibold text-brand-300">
                                  {project.projectNumber}
                                </span>
                                <span className="mt-0.5 block truncate text-xs font-medium text-neutral-100">
                                  {project.quotaDeductorName || '—'}
                                </span>
                              </button>
                              <GripVertical size={15} className="mt-0.5 flex-shrink-0 text-neutral-600 group-hover:text-neutral-400" />
                            </div>
                            <p className="truncate text-[10px] text-neutral-500">مالک: {project.ownerName}</p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {project.city && (
                                <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[9px] text-neutral-400">
                                  {project.city}
                                </span>
                              )}
                              {project.initialArea !== null && (
                                <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[9px] text-neutral-400">
                                  {project.initialArea.toLocaleString('fa-IR')} متر
                                </span>
                              )}
                            </div>
                            <label className="mt-1.5 block">
                              <span className="sr-only">
                                انتقال {project.projectNumber} به {groupBy === 'status' ? 'وضعیت' : 'مرحله'}
                              </span>
                              <select
                                value={project[categoryIdField]}
                                disabled={movingProjectId === project.id}
                                onChange={(event) => void moveProject(project, event.target.value)}
                                className="w-full rounded border border-neutral-800 bg-neutral-950 px-1.5 py-1 text-[10px] text-neutral-300 outline-none transition-colors focus:border-brand-400/50 disabled:opacity-50"
                              >
                                {boardCategories.map((option) => (
                                  <option key={option.id} value={option.id}>
                                    انتقال به {option.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </article>
                        ))}
                        {groupedProjects.length === 0 && (
                          <p className="px-2 py-6 text-center text-xs text-neutral-600">پروژه‌ای در این ستون نیست.</p>
                        )}
                      </div>
                    </section>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-800/70">
            <table className={`w-full ${rowDensity === 'compact' ? 'projects-table--compact min-w-[440px] table-fixed text-xs' : 'min-w-[1000px] text-sm'} text-right`}>
              <thead className="bg-neutral-950/40">
                <tr className="border-b border-neutral-800 text-[11px] text-neutral-500">
                  <th className={`${rowDensity === 'compact' ? 'w-[22%] px-2 py-1.5' : 'px-4 py-3.5'} font-medium`}>شماره پرونده</th>
                  {tableColumns.includes('ownerName') && <th className={`${rowDensity === 'compact' ? 'w-[27%] px-2 py-1.5' : 'px-4 py-3.5'} font-medium`}>مالک</th>}
                  {tableColumns.includes('projectName') && <th className={`${rowDensity === 'compact' ? 'w-[29%] px-2 py-1.5' : 'px-4 py-3.5'} font-medium`}>کسر سهمیه‌کننده</th>}
                  {tableColumns.includes('city') && <th className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-3.5'} font-medium`}>شهر</th>}
                  {tableColumns.includes('initialArea') && <th className={`${rowDensity === 'compact' ? 'w-[22%] px-2 py-1.5' : 'px-4 py-3.5'} font-medium`}>متراژ</th>}
                  {!showDeleted && tableColumns.includes('status') && <th className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-3.5'} font-medium`}>وضعیت</th>}
                  {tableColumns.includes('description') && <th className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-3.5'} font-medium`}>توضیحات</th>}
                  {(showDeleted || rowDensity !== 'compact') && <th className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-3.5'} font-medium`}>{showDeleted ? 'اقدام' : ''}</th>}
                </tr>
              </thead>
              <tbody>
                {visibleProjects.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => !showDeleted && onOpenProject(p.id)}
                    className={`border-b border-neutral-800/60 last:border-0 ${
                      showDeleted
                        ? 'text-neutral-500'
                        : 'cursor-pointer transition-colors hover:bg-neutral-800/45'
                    }`}
                  >
                    <td className={`${rowDensity === 'compact' ? 'truncate px-2 py-1.5' : 'px-4 py-4'} font-semibold text-brand-300`} title={p.projectNumber}>{p.projectNumber}</td>
                    {tableColumns.includes('ownerName') && <td className={`${rowDensity === 'compact' ? 'truncate px-2 py-1.5' : 'px-4 py-4'} font-medium text-neutral-200`} title={p.ownerName}>{p.ownerName}</td>}
                    {tableColumns.includes('projectName') && <td className={`${rowDensity === 'compact' ? 'truncate px-2 py-1.5' : 'px-4 py-4'} text-neutral-400`} title={p.quotaDeductorName ?? undefined}>{p.quotaDeductorName ?? '—'}</td>}
                    {tableColumns.includes('city') && <td className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-4'} text-neutral-400`}>{p.city ?? '—'}</td>}
                    {tableColumns.includes('initialArea') && <td className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-4'} text-neutral-400`}>{p.initialArea ?? '—'}</td>}
                    {!showDeleted && tableColumns.includes('status') && (
                      <td className={rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-3'} onClick={(event) => event.stopPropagation()}>
                        <select
                          value={p.statusId}
                          aria-label={`تغییر وضعیت پرونده ${p.projectNumber}`}
                          disabled={movingProjectId === p.id}
                          onChange={(event) => void changeProjectStatus(p, event.target.value)}
                          className="max-w-36 rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1.5 text-xs text-neutral-300 outline-none transition-colors focus:border-brand-400/50 disabled:opacity-50"
                        >
                          {!statuses.some((status) => status.id === p.statusId) && (
                            <option value={p.statusId}>وضعیت غیرفعال</option>
                          )}
                          {statuses.map((status) => (
                            <option key={status.id} value={status.id}>{status.name}</option>
                          ))}
                        </select>
                      </td>
                    )}
                    {tableColumns.includes('description') && (
                      <td title={p.description ?? undefined} className={`${rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-4'} max-w-[360px] truncate text-neutral-400`}>
                        {p.description ?? '—'}
                      </td>
                    )}
                    {showDeleted && (
                      <td className={rowDensity === 'compact' ? 'px-3 py-2' : 'px-4 py-4'}>
                        <button
                          onClick={() => handleRestore(p.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/10 hover:text-emerald-200"
                        >
                          <ArchiveRestore size={14} />
                          بازگردانی
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            setConfirmPurgeProjectId(p.id)
                            setConfirmPurgeArchive(false)
                          }}
                          disabled={purgingProjectId === p.id || purgingArchive}
                          className="mr-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50"
                        >
                          <Trash2 size={14} />
                          {purgingProjectId === p.id ? 'در حال حذف...' : 'حذف دائمی'}
                        </button>
                      </td>
                    )}
                    {!showDeleted && rowDensity !== 'compact' && (
                      <td className="px-4 py-4 text-neutral-600">
                        <ArrowLeft size={15} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{showDeleted ? 'پروژه‌های بایگانی‌شده' : 'تعداد پروژه‌ها'}</span>
            <span className="rounded-lg bg-neutral-800/80 px-2.5 py-1 font-medium text-neutral-300">
              {visibleProjects.length.toLocaleString('fa-IR')}
            </span>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  )
}
