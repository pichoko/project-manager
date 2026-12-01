import { useCallback, useEffect, useState } from 'react'
import { Download, FilePlus2, FileText, Trash2 } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { InlineQuestion } from '@renderer/shared/ui/InlineQuestion'
import type { ProjectAttachmentRecord } from '@renderer/env'

function formatSize(bytes: number | null): string {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} بایت`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`
}

export function ProjectAttachments({ projectId }: { projectId: string }): JSX.Element {
  const [items, setItems] = useState<ProjectAttachmentRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<ProjectAttachmentRecord | null>(null)

  const load = useCallback(async (): Promise<void> => {
    try {
      const response = await window.api.listProjectAttachments(projectId)
      if (!response.ok || !response.data) {
        setError(response.error?.message ?? 'بارگذاری فایل‌های پروژه ناموفق بود.')
        return
      }
      setItems(response.data)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بارگذاری فایل‌های پروژه ناموفق بود.')
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load])

  const addFiles = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const response = await window.api.addProjectAttachment(projectId)
      if (!response.ok) {
        setError(response.error?.message ?? 'افزودن فایل ناموفق بود.')
        return
      }
      if (response.data?.length) await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'افزودن فایل ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const openFile = async (item: ProjectAttachmentRecord): Promise<void> => {
    try {
      const response = await window.api.openProjectAttachment(item.id)
      if (!response.ok) setError(response.error?.message ?? 'باز کردن فایل ناموفق بود.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'باز کردن فایل ناموفق بود.')
    }
  }

  const removeFile = async (item: ProjectAttachmentRecord): Promise<void> => {
    try {
      const response = await window.api.deleteProjectAttachment(item.id)
      if (!response.ok) {
        setError(response.error?.message ?? 'حذف فایل ناموفق بود.')
        return
      }
      setPendingDelete(null)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حذف فایل ناموفق بود.')
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
            <FileText size={15} className="text-emerald-300" />
            اسناد و پیوست‌ها
          </h3>
          <p className="mt-1 text-xs text-neutral-500">فایل‌ها در پوشه‌ی محلی برنامه ذخیره می‌شوند؛ حداکثر ۱۰۰ مگابایت برای هر فایل.</p>
        </div>
        <Button type="button" onClick={() => void addFiles()} disabled={busy} className="py-2 text-xs">
          <FilePlus2 size={14} />
          {busy ? 'در حال افزودن...' : 'افزودن فایل'}
        </Button>
      </div>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {pendingDelete && (
        <InlineQuestion
          title="حذف فایل پیوست؟"
          description={`فایل «${pendingDelete.fileName}» از پیوست‌های پروژه حذف شود؟`}
          tone="red"
        >
          <Button type="button" variant="danger" onClick={() => void removeFile(pendingDelete)}>
            حذف فایل
          </Button>
          <Button type="button" variant="secondary" onClick={() => setPendingDelete(null)}>
            انصراف
          </Button>
        </InlineQuestion>
      )}
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-800 py-7 text-center text-xs text-neutral-500">هنوز فایلی به این پرونده پیوست نشده است.</p>
      ) : (
        <ul className="divide-y divide-neutral-800/70">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-neutral-800 text-neutral-400">
                  <FileText size={15} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-neutral-200">{item.fileName}</p>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {formatSize(item.fileSize)} · <DualDate date={item.createdAt} />
                  </p>
                </div>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => void openFile(item)} title="باز کردن فایل" className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-800 hover:text-emerald-300">
                  <Download size={15} />
                </button>
                <button type="button" onClick={() => setPendingDelete(item)} title="حذف فایل" className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-red-400/10 hover:text-red-300">
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
