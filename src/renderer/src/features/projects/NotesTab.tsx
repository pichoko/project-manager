import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import { DualDate } from '@renderer/shared/ui/DualDate'
import type { NoteRecord } from '@renderer/env'
import { FilePlus2, StickyNote, Trash2 } from 'lucide-react'

export function NotesTab({ projectId }: { projectId: string }): JSX.Element {
  const [notes, setNotes] = useState<NoteRecord[]>([])
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)

  const load = (): void => {
    window.api.listNotes(projectId).then((res) => {
      if (res.ok && res.data) setNotes(res.data)
    })
  }

  useEffect(load, [projectId])

  const handleAdd = async (): Promise<void> => {
    if (!text.trim()) return
    setSaving(true)
    const res = await window.api.createNote(projectId, text.trim())
    setSaving(false)
    if (res.ok) {
      setText('')
      load()
    }
  }

  const handleDelete = async (id: string): Promise<void> => {
    await window.api.deleteNote(id)
    load()
  }

  return (
    <div className="space-y-4">
      <CollapsibleSection title="یادداشت جدید" description="افزودن یادداشت برای این پروژه" guide="یادداشت را در کادر بنویسید و ثبت کنید. برای جزئیات بلندتر می‌توانید چند خط وارد کنید؛ تاریخ ثبت خودکار درج می‌شود و اطلاعات مالی را در بخش مالی ثبت کنید." icon={FilePlus2}>
      <Card>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="یادداشت، تماس مشتری، یادآوری..."
          className="w-full rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3.5 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/15"
        />
        <div className="mt-2 flex justify-end">
          <Button onClick={handleAdd} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ثبت یادداشت'}
          </Button>
        </div>
      </Card>
      </CollapsibleSection>

      <CollapsibleSection
        title="یادداشت‌های ثبت‌شده"
        description="مشاهده یا حذف یادداشت‌های قبلی"
        guide="یادداشت‌ها همراه تاریخ ثبت نمایش داده می‌شوند. برای حذف، دکمه‌ی کنار همان مورد را بزنید؛ حذف یادداشت از حذف پرونده مستقل است."
        badge={notes.length.toLocaleString('fa-IR')}
        icon={StickyNote}
      >
      <Card>
        {notes.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">هنوز یادداشتی ثبت نشده.</p>
        ) : (
          <ul className="space-y-3">
            {notes.map((n) => (
              <li key={n.id} className="rounded-xl border border-neutral-800/70 bg-neutral-950/35 p-3">
                  <p className="whitespace-pre-wrap text-sm leading-6 text-neutral-200">{n.content}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-neutral-500">
                    <DualDate date={n.createdAt} />
                  </span>
                    <button type="button" onClick={() => handleDelete(n.id)} aria-label="حذف یادداشت" title="حذف یادداشت" className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-rose-400/10 hover:text-rose-300">
                      <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </CollapsibleSection>
    </div>
  )
}
