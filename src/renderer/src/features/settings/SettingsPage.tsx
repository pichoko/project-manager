import { useEffect, useState } from 'react'
import { TariffSettingsSection } from './TariffSettingsSection'
import { BackupSettingsSection } from './BackupSettingsSection'
import { UpdateSettingsSection } from './UpdateSettingsSection'
import { GeneralSettingsSection } from './GeneralSettingsSection'
import { LogsSettingsSection } from './LogsSettingsSection'
import { CollapsibleSection } from '@renderer/shared/ui/CollapsibleSection'
import { MetricCard } from '@renderer/shared/ui/MetricCard'
import { formatJalali } from '@renderer/shared/jalali'
import type { BackupFileInfo, TariffVersionRecord } from '@renderer/env'
import { Archive, CircleDollarSign, DatabaseBackup, Settings, Sparkles, ScrollText } from 'lucide-react'

export function SettingsPage(): JSX.Element {
  const [version, setVersion] = useState<string | null>(null)
  const [autoLaunch, setAutoLaunch] = useState<boolean | null>(null)
  const [backups, setBackups] = useState<BackupFileInfo[] | null>(null)
  const [tariffVersions, setTariffVersions] = useState<TariffVersionRecord[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api.getAppVersion().then(setVersion)
    window.api.getAutoLaunch().then(setAutoLaunch)
    window.api.listBackups().then((res) => {
      if (res.ok && res.data) setBackups(res.data)
      else setError(res.error?.message ?? 'خطا در دریافت وضعیت پشتیبان‌گیری')
    })
    window.api.listTariffVersions().then((res) => {
      if (res.ok && res.data) setTariffVersions(res.data)
      else setError(res.error?.message ?? 'خطا در دریافت نسخه‌ی تعرفه')
    })
  }, [])

  const activeTariff = tariffVersions?.find((tariff) => tariff.isActive)
  const latestBackup = backups
    ? [...backups].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    : undefined

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-xl font-bold">تنظیمات</h1>
        <p className="mt-1 text-sm text-neutral-400">
          وضعیت‌های مهم برنامه در یک نگاه؛ برای تغییر، بخش مربوطه را باز کنید.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="نسخه‌ی برنامه"
          value={version ?? 'در حال دریافت'}
          detail="نسخه‌ی نصب‌شده"
          icon={Sparkles}
          accentClassName="text-sky-300"
        />
        <MetricCard
          label="اجرای خودکار"
          value={autoLaunch === null ? 'در حال دریافت' : autoLaunch ? 'فعال' : 'غیرفعال'}
          detail="هنگام روشن شدن ویندوز"
          icon={Settings}
          accentClassName={autoLaunch ? 'text-emerald-300' : 'text-neutral-300'}
        />
        <MetricCard
          label="پشتیبان‌ها"
          value={
            backups === null
              ? 'در حال دریافت'
              : `${backups.length.toLocaleString('fa-IR')} نسخه`
          }
          detail={
            latestBackup
              ? `آخرین نسخه: ${formatJalali(latestBackup.createdAt)}`
              : backups?.length === 0
                ? 'هنوز پشتیبانی ثبت نشده'
                : 'وضعیت پشتیبان‌گیری'
          }
          icon={DatabaseBackup}
          accentClassName="text-amber-300"
        />
        <MetricCard
          label="تعرفه‌ی پیش‌فرض"
          value={activeTariff?.title ?? (tariffVersions ? 'تنظیم نشده' : 'در حال دریافت')}
          detail={tariffVersions ? `${tariffVersions.length.toLocaleString('fa-IR')} نسخه‌ی تعرفه` : 'نسخه‌ی فعال'}
          icon={CircleDollarSign}
          accentClassName="text-violet-300"
        />
      </div>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      <CollapsibleSection title="تنظیمات عمومی" description="رفتار کلی برنامه و قفل ورود" guide="گزینه‌ی اجرای خودکار، بازشدن برنامه هنگام ورود به ویندوز را کنترل می‌کند. از بخش قفل رمز ورود می‌توانید رمز ۶ تا ۱۲ رقمی بسازید، تغییر دهید یا با واردکردن رمز فعلی غیرفعال کنید. پس از فعال‌سازی، رمز در هر اجرای تازه‌ی برنامه پرسیده می‌شود. رمز با قابلیت رمزنگاری امن ویندوز نگهداری می‌شود؛ این قفل صفحه‌ی ورود است و فایل‌های داده را رمزگذاری نمی‌کند." icon={Settings}>
        <GeneralSettingsSection />
      </CollapsibleSection>
      <CollapsibleSection title="به‌روزرسانی برنامه" description="بررسی نسخه و نصب به‌روزرسانی‌ها" guide="بررسی نسخه را برای دریافت وضعیت آخرین انتشار اجرا کنید. اگر نسخه‌ای آماده‌ی نصب باشد، پیش از نصب کار جاری را ذخیره کنید؛ برنامه ممکن است دوباره راه‌اندازی شود." icon={Sparkles}>
        <UpdateSettingsSection />
      </CollapsibleSection>
      <CollapsibleSection title="پشتیبان‌گیری و بازیابی" description="مدیریت نسخه‌های پشتیبان و اطلاعات" guide="پیش از بازیابی، بازنشانی یا جابه‌جایی اطلاعات، از پایگاه داده نسخه‌ی پشتیبان بگیرید. بازیابی جایگزین داده‌های فعلی می‌شود؛ فایل و تاریخ نسخه را قبل از تأیید بررسی کنید." icon={Archive}>
        <BackupSettingsSection />
      </CollapsibleSection>
      <CollapsibleSection title="تعرفه‌ها" description="تعرفه‌ها و قواعد محاسبه‌ی پروژه" guide="برای سال جدید یک نسخه بسازید؛ می‌توانید قوانین نسخه‌ی قبلی را کپی و سپس نرخ‌ها یا بازه‌ها را اصلاح کنید. نسخه‌ی جدید پیش‌نویس است و فقط پس از ثبت دست‌کم یک قانون بدون هم‌پوشانی قابل فعال‌سازی است." icon={CircleDollarSign}>
        <TariffSettingsSection />
      </CollapsibleSection>
      <CollapsibleSection title="گزارش خطا و کارکرد" description="بررسی و خروجی‌گرفتن از گزارش محلی برنامه" guide="خطاهای فرایند اصلی و رابط برنامه به‌صورت محلی ثبت می‌شوند؛ پیش‌نمایش، آخرین ۵۰۰ ردیف را نشان می‌دهد. برای ارسال به پشتیبانی خروجی بگیرید و قبل از اشتراک‌گذاری مسیرها یا جزئیات حساس را بازبینی کنید." icon={ScrollText}>
        <LogsSettingsSection />
      </CollapsibleSection>
    </div>
  )
}
