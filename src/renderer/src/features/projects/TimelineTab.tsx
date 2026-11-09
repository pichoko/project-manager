import { useEffect, useState } from 'react'
import { Card } from '@renderer/shared/ui/Card'
import { DualDate } from '@renderer/shared/ui/DualDate'
import type { TimelineRecord } from '@renderer/env'
import {
  ArrowLeftRight,
  CircleDollarSign,
  FolderPlus,
  Percent,
  Ruler,
  StickyNote,
  type LucideIcon
} from 'lucide-react'

const EVENT_ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  project_created: { icon: FolderPlus, color: 'text-sky-300 bg-sky-400/10' },
  status_changed: { icon: ArrowLeftRight, color: 'text-brand-300 bg-brand-400/10' },
  stage_changed: { icon: ArrowLeftRight, color: 'text-brand-300 bg-brand-400/10' },
  estimate: { icon: Ruler, color: 'text-violet-300 bg-violet-400/10' },
  discount: { icon: Percent, color: 'text-amber-300 bg-amber-400/10' },
  payment: { icon: CircleDollarSign, color: 'text-emerald-300 bg-emerald-400/10' },
  refund: { icon: CircleDollarSign, color: 'text-rose-300 bg-rose-400/10' },
  quota_deduction_updated: { icon: StickyNote, color: 'text-neutral-300 bg-neutral-800' }
}

export function TimelineTab({ projectId }: { projectId: string }): JSX.Element {
  const [items, setItems] = useState<TimelineRecord[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    window.api.listTimeline(projectId).then((res) => {
      if (res.ok && res.data) setItems(res.data)
      setLoading(false)
    })
  }, [projectId])

  return (
    <Card>
      <h3 className="mb-3 text-sm font-bold">تاریخچه‌ی کامل پروژه</h3>
      {loading ? (
        <p className="py-8 text-center text-sm text-neutral-500">در حال بارگذاری...</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">هنوز رویدادی ثبت نشده.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const eventVisual = EVENT_ICONS[item.eventType] ?? {
              icon: StickyNote,
              color: 'text-neutral-300 bg-neutral-800'
            }
            const EventIcon = eventVisual.icon
            return (
              <li key={item.id} className="flex gap-3 rounded-xl border border-neutral-800/70 bg-neutral-950/35 p-3">
                <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl ${eventVisual.color}`}>
                  <EventIcon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium">{item.title}</span>
                    <span className="text-xs text-neutral-500">
                      <DualDate date={item.eventDate} />
                    </span>
                  </div>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-neutral-500">{item.description}</p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
