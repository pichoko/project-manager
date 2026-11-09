import { CollapsibleSection } from './ui/CollapsibleSection'
import { Construction } from 'lucide-react'

interface ComingSoonPageProps {
  title: string
  description?: string
}

export function ComingSoonPage({ title, description }: ComingSoonPageProps): JSX.Element {
  return (
    <div className="mx-auto max-w-3xl">
      <CollapsibleSection
        title={title}
        description="برای دیدن اطلاعات این بخش، بازش کنید."
        guide="این بخش هنوز در حال توسعه است. توضیح داخل پنل، محدوده‌ی فعلی را مشخص می‌کند؛ برای کارهای موجود از بخش‌های فعال نوار کناری استفاده کنید."
        icon={Construction}
      >
        <p className="text-sm leading-7 text-neutral-400">
          {description ?? 'این بخش هنوز ساخته نشده — در فازهای بعدی اضافه می‌شه.'}
        </p>
      </CollapsibleSection>
    </div>
  )
}
