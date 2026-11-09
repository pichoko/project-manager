import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'
import type { ChecklistItemRecord } from '@renderer/env'
import { Plus, Trash2 } from 'lucide-react'

export function ChecklistTab({ projectId }: { projectId: string }): JSX.Element {
  const [items, setItems] = useState<ChecklistItemRecord[]>([])
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)

  const load = (): void => {
    window.api.listChecklist(projectId).then((res) => {
      if (res.ok && res.data) setItems(res.data)
    })
  }

  useEffect(load, [projectId])

  const handleAdd = async (): Promise<void> => {
    if (!title.trim()) return
    setSaving(true)
    const res = await window.api.createChecklistItem(projectId, title.trim())
    setSaving(false)
    if (res.ok) {
      setTitle('')
      load()
    }
  }

  const handleToggle = async (item: ChecklistItemRecord): Promise<void> => {
    await window.api.toggleChecklistItem(item.id, !item.completed)
    load()
  }

  const handleDelete = async (id: string): Promise<void> => {
    await window.api.deleteChecklistItem(id)
    load()
  }

  const doneCount = items.filter((i) => i.completed).length

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-neutral-100">چک‌لیست</h3>
        {items.length > 0 && (
          <span className="rounded-lg border border-neutral-800 bg-neutral-950/70 px-2.5 py-1 text-xs text-neutral-400">
            {doneCount} از {items.length} انجام شده
          </span>
        )}
      </div>

      {items.length > 0 && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-neutral-800">
          <div
            className="h-full rounded-full bg-emerald-400 transition-[width]"
            style={{ width: `${(doneCount / items.length) * 100}%` }}
          />
        </div>
      )}

      <form className="mb-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void handleAdd() }}>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="عنوان کار جدید..."
          aria-label="عنوان کار جدید"
        />
        <Button type="submit" disabled={saving || !title.trim()}>
          <Plus size={15} />
          افزودن
        </Button>
      </form>

      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">هنوز موردی اضافه نشده.</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800/70 bg-neutral-950/35 px-3 py-2 transition-colors hover:border-neutral-700">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => handleToggle(item)}
                  className="h-4 w-4 flex-shrink-0 accent-emerald-400"
                />
                <span className={`truncate ${item.completed ? 'text-neutral-500 line-through' : 'text-neutral-200'}`}>{item.title}</span>
              </label>
              <button type="button" onClick={() => handleDelete(item.id)} aria-label="حذف مورد چک‌لیست" title="حذف" className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-rose-400/10 hover:text-rose-300">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
