import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { Select } from '@renderer/shared/ui/Select'
import { Input } from '@renderer/shared/ui/Input'
import { Button } from '@renderer/shared/ui/Button'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { JalaliDateInput } from '@renderer/shared/ui/JalaliDateInput'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import type { ProjectEventRecord, ProjectRecord, SettingItem } from '@renderer/env'
import { CalendarClock, Check, History, Pencil, Workflow, X } from 'lucide-react'
import { todayAsIso } from '@renderer/shared/jalali'

interface StatusStageTabProps {
  project: ProjectRecord
  onUpdated: () => void
}

export function StatusStageTab({ project, onUpdated }: StatusStageTabProps): JSX.Element {
  const [statuses, setStatuses] = useState<SettingItem[]>([])
  const [stages, setStages] = useState<SettingItem[]>([])
  const [statusId, setStatusId] = useState(project.statusId)
  const [stageId, setStageId] = useState(project.stageId)
  const [reason, setReason] = useState('')
  const [eventDate, setEventDate] = useState(todayAsIso())
  const [savedEventDate, setSavedEventDate] = useState(todayAsIso())
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const [quotaDeductorName, setQuotaDeductorName] = useState(project.quotaDeductorName ?? '')
  const [quotaDeductionDate, setQuotaDeductionDate] = useState(project.quotaDeductionDate ?? '')
  const [quotaSaving, setQuotaSaving] = useState(false)
  const [quotaSavedMsg, setQuotaSavedMsg] = useState<string | null>(null)

  const [checkerName, setCheckerName] = useState(project.checkerName ?? '')
  const [checkerSaving, setCheckerSaving] = useState(false)
  const [checkerSavedMsg, setCheckerSavedMsg] = useState<string | null>(null)
  const [checkerError, setCheckerError] = useState<string | null>(null)

  const [history, setHistory] = useState<ProjectEventRecord[]>([])
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null)
  const [historyDate, setHistoryDate] = useState('')
  const [historySaving, setHistorySaving] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const loadHistory = (): void => {
    window.api.getProjectStatusStageHistory(project.id).then((res) => {
      if (res.ok && res.data) setHistory(res.data)
    })
  }

  useEffect(() => {
    window.api.listSettings('status').then((res) => {
      if (res.ok && res.data) setStatuses(res.data)
    })
    window.api.listSettings('stage').then((res) => {
      if (res.ok && res.data) setStages(res.data)
    })
    loadHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id])

  const handleSaveStatusStage = async (): Promise<void> => {
    setSaving(true)
    setSavedMsg(null)
    setSaveError(null)
    try {
      if (unchanged) {
        const res = await window.api.updateLatestProjectStatusStageHistoryDate(project.id, eventDate)
        if (!res.ok) {
          setSaveError(res.error?.message ?? 'ویرایش تاریخ آخرین تغییر ناموفق بود.')
          return
        }
        setSavedMsg('تاریخ آخرین تغییر به‌روز شد')
        setSavedEventDate(eventDate)
        loadHistory()
        return
      }

      const res = await window.api.changeProjectStatusStage(project.id, {
        statusId,
        stageId,
        reason: reason || undefined,
        eventDate
      })
      if (!res.ok) {
        setSaveError(res.error?.message ?? 'ثبت تغییر وضعیت یا مرحله ناموفق بود.')
        return
      }
      setSavedMsg('ذخیره شد')
      setSavedEventDate(eventDate)
      setReason('')
      loadHistory()
      onUpdated()
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'ثبت تغییر وضعیت یا مرحله ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const startEditingHistoryDate = (entry: ProjectEventRecord): void => {
    setEditingHistoryId(entry.id)
    setHistoryDate(entry.eventDate.slice(0, 10))
    setHistoryError(null)
  }

  const cancelEditingHistoryDate = (): void => {
    setEditingHistoryId(null)
    setHistoryDate('')
    setHistoryError(null)
  }

  const saveHistoryDate = async (entry: ProjectEventRecord): Promise<void> => {
    setHistorySaving(true)
    setHistoryError(null)
    try {
      const result = await window.api.updateProjectStatusStageHistoryDate(
        project.id,
        entry.id,
        historyDate
      )
      if (!result.ok) {
        setHistoryError(result.error?.message ?? 'ویرایش تاریخ ناموفق بود.')
        return
      }
      cancelEditingHistoryDate()
      loadHistory()
    } catch (cause) {
      setHistoryError(cause instanceof Error ? cause.message : 'ویرایش تاریخ ناموفق بود.')
    } finally {
      setHistorySaving(false)
    }
  }

  const handleSaveQuota = async (): Promise<void> => {
    setQuotaSaving(true)
    setQuotaSavedMsg(null)
    const res = await window.api.updateQuotaDeduction(project.id, {
      quotaDeductorName: quotaDeductorName || undefined,
      quotaDeductionDate: quotaDeductionDate || undefined
    })
    setQuotaSaving(false)
    if (res.ok) {
      setQuotaSavedMsg('ذخیره شد')
      onUpdated()
    }
  }

  const handleSaveChecker = async (): Promise<void> => {
    setCheckerSaving(true)
    setCheckerSavedMsg(null)
    setCheckerError(null)
    try {
      const response = await window.api.updateProject(project.id, {
        checkerName: checkerName.trim() || null
      })
      if (!response.ok) {
        setCheckerError(response.error?.message ?? 'ذخیره‌ی نام چکر ناموفق بود.')
        return
      }
      setCheckerSavedMsg('نام چکر ذخیره شد')
      onUpdated()
    } catch (cause) {
      setCheckerError(cause instanceof Error ? cause.message : 'ذخیره‌ی نام چکر ناموفق بود.')
    } finally {
      setCheckerSaving(false)
    }
  }

  const unchanged = statusId === project.statusId && stageId === project.stageId
  const noChangesToSave = unchanged && eventDate === savedEventDate

  return (
    <div className="space-y-4">
      <CollapsibleSection title="وضعیت و مرحله‌ی فعلی" description="انتخاب و ثبت وضعیت پروژه" guide="وضعیت کلی و مرحله‌ی اجرایی دو مقدار مستقل‌اند. مقدارهای تازه را انتخاب کنید، دلیل را در صورت نیاز بنویسید و ثبت را بزنید تا تاریخچه به‌روزرسانی شود." icon={Workflow} nested>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-neutral-400">وضعیت</label>
            <Select value={statusId} onChange={(e) => setStatusId(e.target.value)}>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-400">مرحله</label>
            <Select value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-neutral-400">دلیل تغییر (اختیاری)</label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="max-w-xs">
          <label className="mb-1 block text-xs text-neutral-400">تاریخ تغییر</label>
          <JalaliDateInput value={eventDate} onChange={setEventDate} />
        </div>
        <div className="border-t border-neutral-800 pt-3">
          <label className="mb-1 block text-xs text-neutral-400" htmlFor="project-checker-name">نام چکر</label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="project-checker-name"
              value={checkerName}
              onChange={(event) => {
                setCheckerName(event.target.value)
                setCheckerSavedMsg(null)
              }}
              placeholder="نام چکر پروژه"
              className="min-w-[220px] flex-1"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleSaveChecker()}
              disabled={checkerSaving || checkerName.trim() === (project.checkerName ?? '')}
            >
              {checkerSaving ? 'در حال ذخیره...' : 'ذخیره‌ی نام چکر'}
            </Button>
          </div>
          {checkerSavedMsg && <p role="status" className="mt-2 text-xs text-emerald-400">{checkerSavedMsg}</p>}
          {checkerError && <p role="alert" className="mt-2 text-xs text-rose-300">{checkerError}</p>}
        </div>
        <div className="flex items-center justify-end gap-3">
          {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
          {saveError && <span role="alert" className="text-xs text-rose-300">{saveError}</span>}
          <Button onClick={handleSaveStatusStage} disabled={saving || noChangesToSave || !eventDate}>
            {saving ? 'در حال ذخیره...' : unchanged ? 'به‌روزرسانی تاریخ آخرین تغییر' : 'ثبت تغییر'}
          </Button>
        </div>
      </Card>
      </CollapsibleSection>

      <CollapsibleSection title="تاریخ کسر سهمیه" description="ثبت مسئول و تاریخ کسر سهمیه" guide="نام مسئول کسر سهمیه و تاریخ مربوط را وارد کنید؛ تاریخ با تقویم شمسی انتخاب می‌شود. این اطلاعات از تاریخچه‌ی تغییر وضعیت جداست." icon={CalendarClock} nested>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-neutral-400">کسر سهمیه‌کننده</label>
            <Input
              value={quotaDeductorName}
              onChange={(e) => setQuotaDeductorName(e.target.value)}
              placeholder="نام مهندس"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-neutral-400">تاریخ کسر سهمیه</label>
            <JalaliDateInput
              value={quotaDeductionDate}
              onChange={(iso) => setQuotaDeductionDate(iso)}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3">
          {quotaSavedMsg && <span className="text-xs text-emerald-400">{quotaSavedMsg}</span>}
          <Button onClick={handleSaveQuota} disabled={quotaSaving}>
            {quotaSaving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </div>
      </Card>
      </CollapsibleSection>

      <CollapsibleSection title="تاریخچه‌ی وضعیت و مرحله" description="مشاهده‌ی تغییرات قبلی" guide="در اینجا مقدار قبلی، مقدار جدید، تاریخ و دلیل تغییر را مرور کنید. برای ثبت تغییر جدید به بخش وضعیت و مرحله‌ی فعلی برگردید." icon={History} nested>
      <Card>
        {history.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">هنوز تغییری ثبت نشده.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {[...history].reverse().map((h) => {
              const canEditDate = h.eventType === 'status_changed' || h.eventType === 'stage_changed'
              return (
                <li key={h.id} className="border-b border-neutral-900 pb-2 last:border-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {h.eventType === 'status_changed' ? 'وضعیت' : 'مرحله'}: {h.oldValue} ←{' '}
                      {h.newValue}
                    </span>
                    {editingHistoryId === h.id ? (
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <div className="min-w-0 flex-1 sm:w-52 sm:flex-none">
                          <JalaliDateInput value={historyDate} onChange={setHistoryDate} />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label="ذخیره‌ی تاریخ"
                          disabled={historySaving || !historyDate}
                          onClick={() => void saveHistoryDate(h)}
                        >
                          <Check size={15} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label="لغو ویرایش تاریخ"
                          disabled={historySaving}
                          onClick={cancelEditingHistoryDate}
                        >
                          <X size={15} />
                        </Button>
                      </div>
                    ) : (
                      <span className="flex items-center gap-1.5 text-neutral-500">
                        <DualDate date={h.eventDate} />
                        {canEditDate && (
                          <Button
                            type="button"
                            variant="ghost"
                            className="px-2 py-1 text-neutral-500"
                            aria-label="ویرایش تاریخ این تغییر"
                            title="ویرایش تاریخ"
                            onClick={() => startEditingHistoryDate(h)}
                          >
                            <Pencil size={13} />
                          </Button>
                        )}
                      </span>
                    )}
                  </div>
                  {editingHistoryId === h.id && historyError && (
                    <p role="alert" className="mt-2 text-xs text-rose-300">{historyError}</p>
                  )}
                  {h.reason && <p className="mt-1 text-xs text-neutral-500">دلیل: {h.reason}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      </CollapsibleSection>
    </div>
  )
}
