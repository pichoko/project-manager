import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import type { ProjectRecord, SettingItem } from '@renderer/env'
import { FolderOpen, Save } from 'lucide-react'

const FIELDS: Array<{ key: keyof ProjectRecord; label: string }> = [
  { key: 'ownerName', label: 'مالک' },
  { key: 'phoneNumber', label: 'شماره تماس' },
  { key: 'city', label: 'شهر' },
  { key: 'referrerName', label: 'ارجاع‌دهنده' },
  { key: 'quotaDeductorName', label: 'کسر سهمیه‌کننده' },
  { key: 'projectCode', label: 'کد پروژه' },
  { key: 'renovationCode', label: 'کد نوسازی' },
  { key: 'registrationPlate', label: 'پلاک ثبتی' },
  { key: 'initialArea', label: 'متراژ (متر مربع)' },
  { key: 'floorCount', label: 'تعداد طبقات (سقف)' },
  { key: 'checkerName', label: 'چکر' }
]

export function OverviewTab({
  project,
  onSaveAsTemplate,
  onProjectUpdated
}: {
  project: ProjectRecord
  onSaveAsTemplate: () => void
  onProjectUpdated: () => void
}): JSX.Element {
  const [frameTypeName, setFrameTypeName] = useState<string | null>(null)
  const [folderPath, setFolderPath] = useState(project.folderPath ?? '')
  const [description, setDescription] = useState(project.description ?? '')
  const [pathType, setPathType] = useState<'file' | 'folder'>('folder')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [pathError, setPathError] = useState<string | null>(null)

  useEffect(() => {
    setFolderPath(project.folderPath ?? '')
    setDescription(project.description ?? '')
  }, [project.folderPath, project.description])

  useEffect(() => {
    if (!project.frameTypeId) return
    window.api.listSettings('frameType').then((res) => {
      if (res.ok && res.data) {
        setFrameTypeName(res.data.find((s: SettingItem) => s.id === project.frameTypeId)?.name ?? null)
      }
    })
  }, [project.frameTypeId])

  const pickPath = async (): Promise<void> => {
    setPathError(null)
    try {
      const path = pathType === 'file' ? await window.api.pickFile() : await window.api.pickFolder()
      if (path) setFolderPath(path)
    } catch (cause) {
      setPathError(cause instanceof Error ? cause.message : 'انتخاب مسیر ناموفق بود.')
    }
  }

  const saveProjectDetails = async (): Promise<void> => {
    setIsSaving(true)
    setSaveError(null)
    try {
      const response = await window.api.updateProject(project.id, {
        folderPath: folderPath.trim() || null,
        description: description.trim() || null
      })
      if (!response.ok) {
        setSaveError(response.error?.message ?? 'ذخیره‌ی اطلاعات تکمیلی ناموفق بود.')
        return
      }
      onProjectUpdated()
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'ذخیره‌ی اطلاعات تکمیلی ناموفق بود.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {FIELDS.map(({ key, label }) => (
        <div key={key} className="min-w-0 rounded-xl border border-neutral-800/70 bg-neutral-950/35 px-3 py-2.5">
          <dt className="text-[11px] text-neutral-500">{label}</dt>
          <dd className="mt-1 break-words text-sm text-neutral-200">{project[key] ? String(project[key]) : '—'}</dd>
        </div>
      ))}
      <div className="min-w-0 rounded-xl border border-neutral-800/70 bg-neutral-950/35 px-3 py-2.5">
        <dt className="text-[11px] text-neutral-500">نوع اسکلت</dt>
        <dd className="mt-1 text-sm text-neutral-200">{frameTypeName ?? '—'}</dd>
      </div>
      <div className="min-w-0 rounded-xl border border-neutral-800/70 bg-neutral-950/35 px-3 py-2.5">
        <dt className="text-[11px] text-neutral-500">فایل یا پوشه‌ی پروژه</dt>
        <dd className="mt-1 text-sm">
        {folderPath ? (
          <button
            onClick={() => void window.api.openFolderPath(folderPath)}
            className="inline-flex items-center gap-1.5 text-emerald-300 transition-colors hover:text-emerald-200"
          >
            <FolderOpen size={14} />
            باز کردن فایل/پوشه
          </button>
        ) : (
          <span className="text-neutral-200">—</span>
        )}
        </dd>
      </div>
      </dl>
      <section className="mt-4 border-t border-neutral-800/70 pt-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-neutral-100">فایل و توضیحات</h2>
          <p className="mt-1 text-xs text-neutral-500">اطلاعات تکمیلی پرونده را از همین بخش تغییر دهید.</p>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="project-folder-path" className="mb-1 block text-xs text-neutral-400">مسیر فایل یا پوشه‌ی پروژه</label>
            <div className="flex flex-wrap gap-2">
              <input
                id="project-folder-path"
                value={folderPath}
                onChange={(event) => setFolderPath(event.target.value)}
                dir="ltr"
                className="h-10 min-w-0 flex-1 rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3 text-sm text-neutral-100 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-400/15"
              />
              <select
                aria-label="نوع مسیر برای انتخاب"
                value={pathType}
                onChange={(event) => setPathType(event.target.value as 'file' | 'folder')}
                className="h-10 rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3 text-xs text-neutral-200"
              >
                <option value="folder">پوشه</option>
                <option value="file">فایل</option>
              </select>
              <Button type="button" variant="secondary" onClick={() => void pickPath()}>
                <FolderOpen size={14} />
                انتخاب مسیر
              </Button>
            </div>
            {pathError && <p role="alert" className="mt-1 text-xs text-red-300">{pathError}</p>}
          </div>
          <div>
            <label htmlFor="project-description" className="mb-1 block text-xs text-neutral-400">توضیحات</label>
            <textarea
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              className="w-full rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3.5 py-2 text-sm text-neutral-100 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-400/15"
            />
          </div>
          {saveError && <p role="alert" className="text-xs text-red-300">{saveError}</p>}
          <div className="flex justify-end">
            <Button type="button" onClick={() => void saveProjectDetails()} disabled={isSaving}>
              <Save size={14} />
              {isSaving ? 'در حال ذخیره...' : 'ذخیره‌ی اطلاعات تکمیلی'}
            </Button>
          </div>
        </div>
      </section>
      <div className="mt-4 flex justify-end border-t border-neutral-800/70 pt-3">
        <Button type="button" variant="secondary" onClick={onSaveAsTemplate}>
          <Save size={14} />
          ذخیره‌ی مشخصات فنی به‌عنوان قالب
        </Button>
      </div>
    </Card>
  )
}
