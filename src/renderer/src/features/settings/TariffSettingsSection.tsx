import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Check, Copy, Pencil, Plus, Save, Star, Trash2, X } from 'lucide-react'
import { Card } from '@renderer/shared/ui/Card'
import { Input } from '@renderer/shared/ui/Input'
import { Select } from '@renderer/shared/ui/Select'
import { Button } from '@renderer/shared/ui/Button'
import { AmountInput } from '@renderer/shared/ui/AmountInput'
import { formatToman } from '@renderer/shared/format'
import { formatJalali, todayAsIso } from '@renderer/shared/jalali'
import type { TariffRuleRecord, TariffVersionRecord } from '@renderer/env'

const DISCIPLINES = [
  ['civil', 'عمران'],
  ['architecture', 'معماری'],
  ['mechanical', 'مکانیکی'],
  ['electrical', 'برقی'],
  ['coordination', 'هماهنگ‌کننده']
] as const

interface RuleDraft {
  discipline: string
  minFloors: string
  maxFloors: string
  minArea: string
  maxArea: string
  unitRate: string
}

const EMPTY_RULE: RuleDraft = {
  discipline: 'civil',
  minFloors: '',
  maxFloors: '',
  minArea: '',
  maxArea: '',
  unitRate: ''
}

function rangesOverlap(aMin: number, aMax: number | null, bMin: number, bMax: number | null): boolean {
  return (aMax === null || bMin <= aMax) && (bMax === null || aMin <= bMax)
}

function validateRuleDraft(draft: RuleDraft, existing: TariffRuleRecord[], ignoreId?: string): string | null {
  const minFloors = Number(draft.minFloors)
  const maxFloors = draft.maxFloors ? Number(draft.maxFloors) : null
  const minArea = Number(draft.minArea)
  const maxArea = draft.maxArea ? Number(draft.maxArea) : null
  const unitRate = Number(draft.unitRate)

  if (!Number.isSafeInteger(minFloors) || minFloors < 1) return 'حداقل تعداد سقف باید عدد صحیح و مثبت باشد.'
  if (maxFloors !== null && (!Number.isSafeInteger(maxFloors) || maxFloors < minFloors)) {
    return 'حداکثر سقف باید خالی یا بزرگ‌تر/مساوی حداقل باشد.'
  }
  if (!Number.isFinite(minArea) || minArea <= 0) return 'حداقل متراژ باید بزرگ‌تر از صفر باشد.'
  if (maxArea !== null && (!Number.isFinite(maxArea) || maxArea < minArea)) {
    return 'حداکثر متراژ باید خالی یا بزرگ‌تر/مساوی حداقل باشد.'
  }
  if (!Number.isSafeInteger(unitRate) || unitRate <= 0) return 'تعرفه باید عدد صحیح و بزرگ‌تر از صفر باشد.'

  const conflict = existing.find((rule) =>
    rule.id !== ignoreId &&
    rule.discipline === draft.discipline &&
    rangesOverlap(minFloors, maxFloors, rule.minFloors, rule.maxFloors) &&
    rangesOverlap(minArea, maxArea, rule.minArea, rule.maxArea)
  )
  if (conflict) return `این بازه با قانون «${DISCIPLINES.find(([id]) => id === conflict.discipline)?.[1] ?? conflict.discipline}، ${conflict.minFloors} سقف» هم‌پوشانی دارد.`
  return null
}

function toDraft(rule: TariffRuleRecord): RuleDraft {
  return {
    discipline: rule.discipline,
    minFloors: String(rule.minFloors),
    maxFloors: rule.maxFloors == null ? '' : String(rule.maxFloors),
    minArea: String(rule.minArea),
    maxArea: rule.maxArea == null ? '' : String(rule.maxArea),
    unitRate: String(rule.unitRate)
  }
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
}

function asRuleInput(draft: RuleDraft, tariffVersionId: string, displayOrder: number) {
  return {
    tariffVersionId,
    discipline: draft.discipline,
    minFloors: Number(draft.minFloors),
    maxFloors: draft.maxFloors ? Number(draft.maxFloors) : undefined,
    minArea: Number(draft.minArea),
    maxArea: draft.maxArea ? Number(draft.maxArea) : undefined,
    unitRate: Number(draft.unitRate),
    displayOrder
  }
}

export function TariffSettingsSection(): JSX.Element {
  const [versions, setVersions] = useState<TariffVersionRecord[]>([])
  const [selectedVersionId, setSelectedVersionId] = useState('')
  const [rules, setRules] = useState<TariffRuleRecord[]>([])
  const [pageError, setPageError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [versionDialogOpen, setVersionDialogOpen] = useState(false)
  const [ruleDialogOpen, setRuleDialogOpen] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [newYear, setNewYear] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newTitleEdited, setNewTitleEdited] = useState(false)
  const [copyFrom, setCopyFrom] = useState('')
  const [ruleDraft, setRuleDraft] = useState<RuleDraft>(EMPTY_RULE)
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<RuleDraft>(EMPTY_RULE)
  const [editingError, setEditingError] = useState<string | null>(null)

  const selectedVersion = versions.find((version) => version.id === selectedVersionId)
  const ruleOverlapCount = useMemo(() => {
    let count = 0
    for (let index = 0; index < rules.length; index += 1) {
      const current = rules[index]
      if (rules.slice(index + 1).some((other) =>
        other.discipline === current.discipline &&
        rangesOverlap(current.minFloors, current.maxFloors, other.minFloors, other.maxFloors) &&
        rangesOverlap(current.minArea, current.maxArea, other.minArea, other.maxArea)
      )) count += 1
    }
    return count
  }, [rules])

  const loadVersions = async (preferredId?: string): Promise<void> => {
    try {
      const response = await window.api.listTariffVersions()
      if (!response.ok || !response.data) {
        setPageError(response.error?.message ?? 'دریافت نسخه‌های تعرفه ناموفق بود.')
        return
      }
      setVersions(response.data)
      setSelectedVersionId((current) =>
        preferredId && response.data!.some((item) => item.id === preferredId)
          ? preferredId
          : response.data!.some((item) => item.id === current)
            ? current
            : response.data![0]?.id ?? ''
      )
      setPageError(null)
    } catch (cause) {
      setPageError(cause instanceof Error ? cause.message : 'دریافت نسخه‌های تعرفه ناموفق بود.')
    }
  }

  const loadRules = async (versionId: string): Promise<void> => {
    if (!versionId) {
      setRules([])
      return
    }
    try {
      const response = await window.api.listTariffRules(versionId)
      if (!response.ok || !response.data) {
        setPageError(response.error?.message ?? 'دریافت قوانین تعرفه ناموفق بود.')
        return
      }
      setRules(response.data)
      setPageError(null)
    } catch (cause) {
      setPageError(cause instanceof Error ? cause.message : 'دریافت قوانین تعرفه ناموفق بود.')
    }
  }

  useEffect(() => {
    void loadVersions()
  }, [])

  useEffect(() => {
    setEditingRuleId(null)
    void loadRules(selectedVersionId)
  }, [selectedVersionId])

  const openVersionDialog = (): void => {
    const currentYear = Number(formatJalali(todayAsIso()).split('/')[0].replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))))
    const latestYear = Math.max(0, ...versions.map((version) => version.year))
    const suggestedYear = Math.max(currentYear, latestYear + 1)
    const sourceVersion = [...versions].sort((left, right) => right.year - left.year)[0]
    setNewYear(String(suggestedYear))
    setNewTitle(`تعرفه سال ${suggestedYear}`)
    setNewTitleEdited(false)
    setCopyFrom(sourceVersion?.id ?? '')
    setDialogError(null)
    setVersionDialogOpen(true)
  }

  const handleCreateVersion = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const year = Number(newYear)
    if (!Number.isSafeInteger(year) || year < 1300 || year > 1600) {
      setDialogError('سال شمسی را بین ۱۳۰۰ تا ۱۶۰۰ وارد کنید.')
      return
    }
    if (versions.some((version) => version.year === year)) {
      setDialogError('برای این سال قبلاً نسخه‌ی تعرفه ساخته شده است.')
      return
    }
    if (!newTitle.trim()) {
      setDialogError('عنوان نسخه را وارد کنید.')
      return
    }
    setBusy(true)
    setDialogError(null)
    try {
      const response = await window.api.createTariffVersion({
        year,
        title: newTitle.trim(),
        copyFromVersionId: copyFrom || undefined
      })
      if (!response.ok || !response.data) {
        setDialogError(response.error?.message ?? 'ساخت نسخه‌ی تعرفه ناموفق بود.')
        return
      }
      setVersionDialogOpen(false)
      await loadVersions(response.data.id)
    } catch (cause) {
      setDialogError(cause instanceof Error ? cause.message : 'ساخت نسخه‌ی تعرفه ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const handleSetDefault = async (): Promise<void> => {
    if (!selectedVersionId || rules.length === 0 || ruleOverlapCount > 0) return
    setBusy(true)
    setPageError(null)
    try {
      const response = await window.api.setActiveTariffVersion(selectedVersionId)
      if (!response.ok) {
        setPageError(response.error?.message ?? 'تنظیم تعرفه‌ی پیش‌فرض ناموفق بود.')
        return
      }
      await loadVersions(selectedVersionId)
    } catch (cause) {
      setPageError(cause instanceof Error ? cause.message : 'تنظیم تعرفه‌ی پیش‌فرض ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const openRuleDialog = (): void => {
    setRuleDraft(EMPTY_RULE)
    setDialogError(null)
    setRuleDialogOpen(true)
  }

  const handleAddRule = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!selectedVersionId) return
    const validationError = validateRuleDraft(ruleDraft, rules)
    if (validationError) {
      setDialogError(validationError)
      return
    }
    setBusy(true)
    setDialogError(null)
    try {
      const response = await window.api.createTariffRule(asRuleInput(ruleDraft, selectedVersionId, rules.length + 1))
      if (!response.ok) {
        setDialogError(response.error?.message ?? 'افزودن بازه ناموفق بود.')
        return
      }
      setRuleDialogOpen(false)
      await loadRules(selectedVersionId)
    } catch (cause) {
      setDialogError(cause instanceof Error ? cause.message : 'افزودن بازه ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const saveRule = async (rule: TariffRuleRecord): Promise<void> => {
    const validationError = validateRuleDraft(editingDraft, rules, rule.id)
    if (validationError) {
      setEditingError(validationError)
      return
    }
    setBusy(true)
    setEditingError(null)
    try {
      const { tariffVersionId: _versionId, displayOrder: _order, ...input } =
        asRuleInput(editingDraft, rule.tariffVersionId, rule.displayOrder)
      const response = await window.api.updateTariffRule(rule.id, {
        ...input,
        maxFloors: editingDraft.maxFloors ? Number(editingDraft.maxFloors) : null,
        maxArea: editingDraft.maxArea ? Number(editingDraft.maxArea) : null
      })
      if (!response.ok) {
        setEditingError(response.error?.message ?? 'ویرایش قانون ناموفق بود.')
        return
      }
      setEditingRuleId(null)
      await loadRules(selectedVersionId)
    } catch (cause) {
      setEditingError(cause instanceof Error ? cause.message : 'ویرایش قانون ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const deleteRule = async (id: string): Promise<void> => {
    setBusy(true)
    setPageError(null)
    try {
      const response = await window.api.deleteTariffRule(id)
      if (!response.ok) {
        setPageError(response.error?.message ?? 'حذف قانون ناموفق بود.')
        return
      }
      await loadRules(selectedVersionId)
    } catch (cause) {
      setPageError(cause instanceof Error ? cause.message : 'حذف قانون ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-100">تعرفه‌ها</h3>
            <p className="mt-1 text-xs text-neutral-500">نسخه‌های سالانه مستقل‌اند؛ اصلاح نرخ‌ها روی محاسبه‌های قبلی اثر نمی‌گذارد.</p>
          </div>
          <Button type="button" onClick={openVersionDialog}>
            <Plus size={15} />
            تعرفه‌ی سال جدید
          </Button>
        </div>

        {pageError && <p role="alert" className="rounded-lg bg-red-400/10 px-3 py-2 text-xs text-red-300">{pageError}</p>}

        {versions.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm font-medium text-neutral-200">هنوز نسخه‌ی تعرفه‌ای ثبت نشده</p>
            <p className="mt-1 text-xs text-neutral-500">با ساخت نسخه‌ی سال جدید، بازه‌های تعرفه را ثبت کنید.</p>
            <Button type="button" onClick={openVersionDialog} className="mt-4"><Plus size={15} /> ساخت اولین تعرفه</Button>
          </Card>
        ) : (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {versions.map((version) => (
                <button
                  key={version.id}
                  type="button"
                  onClick={() => setSelectedVersionId(version.id)}
                  className={`flex flex-shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                    version.id === selectedVersionId
                      ? 'border-brand-400/40 bg-brand-400/10 text-brand-100'
                      : 'border-neutral-800 bg-neutral-900/50 text-neutral-400 hover:bg-neutral-800'
                  }`}
                >
                  <span className="flex flex-col items-start gap-0.5">
                    <span className="font-semibold">{version.year.toLocaleString('fa-IR', { useGrouping: false })}</span>
                    <span className="max-w-32 truncate text-[10px] text-neutral-500">{version.title}</span>
                  </span>
                  {version.isActive && <span className="rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-[10px] text-emerald-300">پیش‌فرض</span>}
                </button>
              ))}
            </div>

            {selectedVersion && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-neutral-100">{selectedVersion.title}</h4>
                      {selectedVersion.isActive && <span className="rounded-md bg-emerald-400/15 px-2 py-1 text-[10px] text-emerald-300"><Star size={11} className="ml-1 inline" />نسخه‌ی پیش‌فرض</span>}
                    </div>
                    <p className="mt-1 text-xs text-neutral-500">{rules.length.toLocaleString('fa-IR')} بازه‌ی تعرفه · نسخه‌ی مستقل سال {selectedVersion.year.toLocaleString('fa-IR', { useGrouping: false })}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!selectedVersion.isActive && (
                      <Button type="button" variant="secondary" onClick={() => void handleSetDefault()} disabled={busy || rules.length === 0 || ruleOverlapCount > 0}>
                        <Check size={14} />
                        فعال‌سازی
                      </Button>
                    )}
                    <Button type="button" variant="secondary" onClick={openRuleDialog}>
                      <Plus size={14} />
                      افزودن بازه
                    </Button>
                  </div>
                </div>

                {ruleOverlapCount > 0 && (
                  <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-200">
                    <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" />
                    <span>{ruleOverlapCount.toLocaleString('fa-IR')} قانون با بازه‌ی دیگری هم‌پوشانی دارد؛ این نسخه تا رفع تداخل فعال نمی‌شود.</span>
                  </div>
                )}
                {rules.length === 0 && !selectedVersion.isActive && (
                  <p className="text-xs text-neutral-500">برای فعال‌سازی، ابتدا دست‌کم یک بازه‌ی معتبر به این نسخه اضافه کنید.</p>
                )}

                {rules.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-700 px-4 py-8 text-center">
                    <p className="text-xs text-neutral-400">برای این سال هنوز بازه‌ای ثبت نشده است.</p>
                    <Button type="button" variant="secondary" className="mt-3" onClick={openRuleDialog}><Plus size={14} />افزودن اولین بازه</Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-neutral-800">
                    <table className="w-full min-w-[680px] text-right text-xs">
                      <thead className="bg-neutral-950/65 text-neutral-500">
                        <tr>
                          <th className="px-3 py-3 font-medium">رشته</th>
                          <th className="px-3 py-3 font-medium">تعداد سقف</th>
                          <th className="px-3 py-3 font-medium">متراژ (مترمربع)</th>
                          <th className="px-3 py-3 font-medium">تعرفه هر متر</th>
                          <th className="w-24 px-3 py-3 font-medium">ویرایش</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rules.map((rule) => editingRuleId === rule.id ? (
                          <tr key={rule.id} className="border-t border-brand-400/20 bg-brand-400/[0.035]">
                            <td className="px-3 py-2">
                              <Select value={editingDraft.discipline} onChange={(event) => setEditingDraft({ ...editingDraft, discipline: event.target.value })}>
                                {DISCIPLINES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                              </Select>
                            </td>
                            <td className="px-3 py-2"><RangeInputs min={editingDraft.minFloors} max={editingDraft.maxFloors} onMin={(minFloors) => setEditingDraft({ ...editingDraft, minFloors })} onMax={(maxFloors) => setEditingDraft({ ...editingDraft, maxFloors })} /></td>
                            <td className="px-3 py-2"><RangeInputs min={editingDraft.minArea} max={editingDraft.maxArea} onMin={(minArea) => setEditingDraft({ ...editingDraft, minArea })} onMax={(maxArea) => setEditingDraft({ ...editingDraft, maxArea })} /></td>
                            <td className="px-3 py-2"><AmountInput value={editingDraft.unitRate} onChange={(unitRate) => setEditingDraft({ ...editingDraft, unitRate })} /></td>
                            <td className="px-3 py-2">
                              <div className="flex gap-1">
                                <button type="button" disabled={busy} onClick={() => void saveRule(rule)} aria-label="ذخیره قانون" className="rounded-lg p-2 text-emerald-300 hover:bg-emerald-400/10 disabled:opacity-50"><Save size={15} /></button>
                                <button type="button" disabled={busy} onClick={() => { setEditingRuleId(null); setEditingError(null) }} aria-label="انصراف از ویرایش" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-800"><X size={15} /></button>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          <tr key={rule.id} className="border-t border-neutral-800/70 hover:bg-neutral-800/25">
                            <td className="px-3 py-3 font-medium text-neutral-200">{DISCIPLINES.find(([id]) => id === rule.discipline)?.[1] ?? rule.discipline}</td>
                            <td className="px-3 py-3 text-neutral-400">{rule.minFloors.toLocaleString('fa-IR')} تا {rule.maxFloors?.toLocaleString('fa-IR') ?? '∞'}</td>
                            <td className="px-3 py-3 text-neutral-400">{rule.minArea.toLocaleString('fa-IR')} تا {rule.maxArea?.toLocaleString('fa-IR') ?? '∞'}</td>
                            <td className="px-3 py-3 font-semibold text-neutral-200">{formatToman(rule.unitRate)}</td>
                            <td className="px-3 py-2">
                              <div className="flex gap-1">
                                <button type="button" disabled={busy} onClick={() => { setEditingRuleId(rule.id); setEditingDraft(toDraft(rule)); setEditingError(null) }} aria-label="ویرایش قانون" title="ویرایش سریع" className="rounded-lg p-2 text-neutral-500 hover:bg-brand-400/10 hover:text-brand-200"><Pencil size={14} /></button>
                                <button type="button" disabled={busy} onClick={() => void deleteRule(rule.id)} aria-label="حذف قانون تعرفه" title="حذف" className="rounded-lg p-2 text-neutral-500 hover:bg-red-400/10 hover:text-red-300"><Trash2 size={14} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {editingError && <p role="alert" className="border-t border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300">{editingError}</p>}
                  </div>
                )}
              </Card>
            )}
          </>
        )}
      </div>

      {versionDialogOpen && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setVersionDialogOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="new-tariff-title" className="w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-700 bg-neutral-950 shadow-2xl shadow-black/50" dir="rtl">
            <header className="flex items-start justify-between gap-3 border-b border-neutral-800 px-5 py-4">
              <div><h3 id="new-tariff-title" className="text-base font-bold text-neutral-100">ساخت تعرفه‌ی سال جدید</h3><p className="mt-1 text-xs text-neutral-500">نسخه‌ی تازه پیش‌نویس می‌ماند و تعرفه‌ی پیش‌فرض را تغییر نمی‌دهد.</p></div>
              <button type="button" disabled={busy} onClick={() => setVersionDialogOpen(false)} aria-label="بستن" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-100"><X size={17} /></button>
            </header>
            <form onSubmit={(event) => void handleCreateVersion(event)} className="space-y-4 px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                <div><label htmlFor="tariff-year" className="mb-1 block text-xs text-neutral-400">سال شمسی</label><Input id="tariff-year" inputMode="numeric" value={newYear} onChange={(event) => { const year = normalizeDigits(event.target.value).replace(/[^\d]/g, ''); setNewYear(year); if (!newTitleEdited) setNewTitle(`تعرفه سال ${year}`) }} /></div>
                <div><label htmlFor="tariff-title" className="mb-1 block text-xs text-neutral-400">عنوان نسخه</label><Input id="tariff-title" value={newTitle} onChange={(event) => { setNewTitle(event.target.value); setNewTitleEdited(true) }} /></div>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs text-neutral-400">شروع از نسخه‌ی قبلی</span>
                <Select value={copyFrom} onChange={(event) => setCopyFrom(event.target.value)}>
                  <option value="">شروع با قوانین خالی</option>
                  {versions.map((version) => <option key={version.id} value={version.id}>{version.title} · {version.year.toLocaleString('fa-IR', { useGrouping: false })}</option>)}
                </Select>
              </label>
              <p className="flex items-start gap-2 rounded-lg bg-neutral-900 px-3 py-2.5 text-[11px] leading-5 text-neutral-400"><Copy size={14} className="mt-0.5 flex-shrink-0 text-brand-300" />با کپی‌کردن، قوانین نسخه‌ی مبنا جداگانه در نسخه‌ی جدید ثبت می‌شوند؛ ویرایش آن‌ها نسخه‌ی اصلی را تغییر نمی‌دهد.</p>
              {dialogError && <p role="alert" className="text-xs text-red-300">{dialogError}</p>}
              <footer className="flex justify-end gap-2 border-t border-neutral-800 pt-3">
                <Button type="button" variant="secondary" onClick={() => setVersionDialogOpen(false)} disabled={busy}>انصراف</Button>
                <Button type="submit" disabled={busy}><Plus size={15} />{busy ? 'در حال ساخت...' : 'ساخت پیش‌نویس'}</Button>
              </footer>
            </form>
          </section>
        </div>,
        document.body
      )}

      {ruleDialogOpen && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setRuleDialogOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="new-rule-title" className="w-full max-w-2xl overflow-hidden rounded-2xl border border-neutral-700 bg-neutral-950 shadow-2xl shadow-black/50" dir="rtl">
            <header className="flex items-start justify-between gap-3 border-b border-neutral-800 px-5 py-4">
              <div><h3 id="new-rule-title" className="text-base font-bold text-neutral-100">افزودن بازه‌ی تعرفه</h3><p className="mt-1 text-xs text-neutral-500">بازه‌ی سقف و متراژ نباید با قانون هم‌رشته هم‌پوشانی داشته باشد.</p></div>
              <button type="button" disabled={busy} onClick={() => setRuleDialogOpen(false)} aria-label="بستن" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-100"><X size={17} /></button>
            </header>
            <form onSubmit={(event) => void handleAddRule(event)} className="space-y-4 px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label><span className="mb-1 block text-xs text-neutral-400">رشته</span><Select value={ruleDraft.discipline} onChange={(event) => setRuleDraft({ ...ruleDraft, discipline: event.target.value })}>{DISCIPLINES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></label>
                <label><span className="mb-1 block text-xs text-neutral-400">تعرفه (تومان به‌ازای هر متر)</span><AmountInput value={ruleDraft.unitRate} onChange={(unitRate) => setRuleDraft({ ...ruleDraft, unitRate })} /></label>
                <div><span className="mb-1 block text-xs text-neutral-400">بازه‌ی تعداد سقف</span><RangeInputs min={ruleDraft.minFloors} max={ruleDraft.maxFloors} onMin={(minFloors) => setRuleDraft({ ...ruleDraft, minFloors })} onMax={(maxFloors) => setRuleDraft({ ...ruleDraft, maxFloors })} /></div>
                <div><span className="mb-1 block text-xs text-neutral-400">بازه‌ی متراژ (مترمربع)</span><RangeInputs min={ruleDraft.minArea} max={ruleDraft.maxArea} onMin={(minArea) => setRuleDraft({ ...ruleDraft, minArea })} onMax={(maxArea) => setRuleDraft({ ...ruleDraft, maxArea })} /></div>
              </div>
              <p className="text-[11px] text-neutral-500">خالی‌گذاشتن حد بالا به‌معنای «بدون محدودیت» است.</p>
              {dialogError && <p role="alert" className="text-xs text-red-300">{dialogError}</p>}
              <footer className="flex justify-end gap-2 border-t border-neutral-800 pt-3">
                <Button type="button" variant="secondary" onClick={() => setRuleDialogOpen(false)} disabled={busy}>انصراف</Button>
                <Button type="submit" disabled={busy}><Plus size={15} />{busy ? 'در حال ثبت...' : 'ثبت بازه'}</Button>
              </footer>
            </form>
          </section>
        </div>,
        document.body
      )}
    </>
  )
}

function RangeInputs({
  min,
  max,
  onMin,
  onMax
}: {
  min: string
  max: string
  onMin: (value: string) => void
  onMax: (value: string) => void
}): JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Input type="number" min="0" step="any" value={min} onChange={(event) => onMin(event.target.value)} placeholder="از" aria-label="حداقل بازه" />
      <Input type="number" min="0" step="any" value={max} onChange={(event) => onMax(event.target.value)} placeholder="تا ∞" aria-label="حداکثر بازه (خالی یعنی بدون محدودیت)" />
    </div>
  )
}
