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
  { key: 'initialArea', label: 'متراژ (متر مربع)' },
  { key: 'floorCount', label: 'تعداد طبقات (سقف)' },
  { key: 'checkerName', label: 'چکر' },
  { key: 'description', label: 'توضیحات' }
]

export function OverviewTab({ project, onSaveAsTemplate }: { project: ProjectRecord; onSaveAsTemplate: () => void }): JSX.Element {
  const [frameTypeName, setFrameTypeName] = useState<string | null>(null)
  const folderPath = project.folderPath

  useEffect(() => {
    if (!project.frameTypeId) return
    window.api.listSettings('frameType').then((res) => {
      if (res.ok && res.data) {
        setFrameTypeName(res.data.find((s: SettingItem) => s.id === project.frameTypeId)?.name ?? null)
      }
    })
  }, [project.frameTypeId])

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
      <div className="mt-4 flex justify-end border-t border-neutral-800/70 pt-3">
        <Button type="button" variant="secondary" onClick={onSaveAsTemplate}>
          <Save size={14} />
          ذخیره‌ی مشخصات فنی به‌عنوان قالب
        </Button>
      </div>
    </Card>
  )
}
