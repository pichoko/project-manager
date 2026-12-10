import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { GlobalSearch } from './GlobalSearch'
import { FloatingCalculator } from './FloatingCalculator'
import { PageGuide, type PageGuideContent } from './PageGuide'

function getPageGuide(pathname: string): PageGuideContent {
  if (pathname === '/dashboard') {
    return {
      title: 'شروع کار از داشبورد',
      steps: [
        'پیشنهاد امروز از موعدهای عقب‌افتاده، موعد امروز، پیگیری مهم و نزدیک، سپس بزرگ‌ترین مانده‌ی باز اولویت می‌گیرد و مستقیم به همان یادآور یا پرونده می‌رود.',
        'برای انجام یک یادآور از همان کارت اقدام کنید؛ برای قسط یا مانده‌ی مالی، روی مورد بزنید تا پرونده‌ی مربوط باز شود.',
        'شاخص‌های پروژه و مالی، نمای کلی هستند؛ روی پروژه‌ی اخیر بزنید تا مستقیم وارد پرونده شوید.',
        'از جستجوی بالای برنامه برای یافتن پرونده با شماره، نام مالک، نام پروژه یا توضیحات استفاده کنید؛ میانبر آن Ctrl+K است.',
        'یادآور یا قسطی که در این صفحه انجام می‌دهید، در صفحه‌ی پروژه و بخش مربوطه هم به‌روز خواهد شد.'
      ]
    }
  }
  if (pathname === '/projects/new') {
    return {
      title: 'ثبت پروژه',
      steps: [
        'شماره‌ی پرونده و نام مالک الزامی‌اند؛ شماره را دقیقاً با همان قالبی وارد کنید که در اسناد استفاده می‌کنید.',
        'در صورت داشتن قالب، آن را انتخاب کنید تا شهر و مشخصات فنی پیشنهادی وارد شوند؛ پیش از ثبت می‌توانید آن‌ها را تغییر دهید.',
        'در مرحله‌ی اطلاعات تکمیلی، تماس، مشخصات فنی، کدها و پلاک ثبتی را وارد کنید؛ این موارد اختیاری‌اند.',
        'پس از ثبت، مسیر فایل و توضیحات را از زیربخش «فایل و توضیحات» در اطلاعات پروژه اضافه یا ویرایش کنید.',
        'ذخیره، پرونده را می‌سازد و مستقیم به صفحه‌ی همان پروژه می‌برد؛ بستن فرم پس از تغییر، تأیید می‌خواهد.'
      ]
    }
  }
  if (pathname.startsWith('/projects/') && pathname.endsWith('/edit')) {
    return {
      title: 'ویرایش پروژه',
      steps: [
        'اطلاعات پایه و مشخصات پرونده را در بخش مربوط اصلاح کنید؛ شماره‌ی پرونده باید یکتا بماند.',
        'برای تغییر وضعیت یا مرحله از بخش «وضعیت و مرحله» در پرونده استفاده کنید تا دلیل و تاریخچه‌ی تغییر ثبت شود.',
        'ذخیره را از نوار پایین فرم بزنید؛ اگر تغییرات ذخیره‌نشده داشته باشید، خروج از فرم تأیید می‌خواهد.',
        'پس از ذخیره به پرونده برمی‌گردید؛ اطلاعات و شاخص‌های بالای آن را مرور کنید.'
      ]
    }
  }
  if (pathname.startsWith('/projects/')) {
    return {
      title: 'مدیریت پرونده‌ی پروژه',
      steps: [
        'بالای پرونده اطلاعات مالک، وضعیت، مرحله، مشخصات فنی، موعد بعدی و مانده‌ی مالی را یک‌جا نشان می‌دهد.',
        '«ثبت پرداخت» بخش مالی را باز می‌کند و ورودی مبلغ را آماده می‌گذارد؛ روش پرداخت آخر نیز برای ورود بعدی به خاطر سپرده می‌شود.',
        'در بخش مالی برآورد، تخفیف، پرداخت، استرداد و اقساط را ثبت کنید؛ تاریخچه و مانده پس از ثبت به‌روز می‌شوند.',
        'وضعیت و مرحله را از بخش مخصوص آن تغییر دهید؛ یادداشت، چک‌لیست، پیگیری و فایل‌ها نیز در بخش‌های جداگانه‌ی پرونده‌اند.',
        'از «ذخیره به‌عنوان قالب» فقط برای مشخصات فنی عمومی استفاده کنید؛ اطلاعات مالک و شماره‌ی پرونده وارد قالب نمی‌شوند.'
      ]
    }
  }
  if (pathname === '/projects') {
    return {
      title: 'یافتن و پیگیری پروژه‌ها',
      steps: [
        'جستجو، فیلتر وضعیت و نمای «نیازمند پیگیری» در همین فهرست باقی می‌مانند. نمای پیگیری پروژه‌های دارای مانده یا یادآور باز را نشان می‌دهد.',
        'نمای جدول برای بررسی سریع و تغییر وضعیت، کانبان برای جابه‌جایی بین ستون‌ها، و تقویم برای مرور تاریخ‌های پروژه است؛ انتخاب نما حفظ می‌شود.',
        'در کانبان می‌توانید کارت را به ستون دیگر بکشید؛ تغییر وضعیت یا مرحله ثبت می‌شود و تا چند ثانیه امکان «واگرد» دارد.',
        'روی ردیف یا کارت بزنید تا مستقیم وارد پرونده شوید؛ برای جستجوی سریع از هر صفحه Ctrl+K را بزنید.',
        'دکمه‌ی بایگانی پروژه‌های حذف‌شده‌ی نرم را نمایش می‌دهد؛ آن‌ها را می‌توان از همان‌جا بازیابی کرد.'
      ]
    }
  }
  if (pathname === '/reminders') {
    return {
      title: 'پیگیری کارها و یادآورها',
      steps: [
        'عنوان و تاریخ سررسید را وارد کنید؛ ساعت، توضیح و اولویت برای دقیق‌تر کردن پیگیری اختیاری‌اند.',
        'پروژه را انتخاب کنید تا یادآور در پرونده هم دیده شود؛ اگر پروژه‌ای انتخاب نشود، یادآور عمومی خواهد بود.',
        'از تقویم ماهانه برای دیدن توزیع موعدها استفاده کنید و یک روز را برای مرور کارهای همان روز انتخاب کنید.',
        'یادآورهای باز، انجام‌شده و لغوشده از هم جدا هستند؛ وضعیت را از فهرست تغییر دهید و سابقه را در بخش بایگانی ببینید.',
        'شاخص‌های بالای صفحه تعداد باز، عقب‌افتاده و موعدهای امروز را خلاصه می‌کنند.'
      ]
    }
  }
  if (pathname === '/payments') {
    return {
      title: 'مرور وضعیت دریافت‌ها',
      steps: [
        'کارت‌های بالای صفحه مجموع دریافتی، استرداد، دریافتی خالص و مانده‌ی مطالبات را نشان می‌دهند.',
        'نمودار خالص ماهانه را پس از کسر استرداد و دستمزد مهر نشان می‌دهد؛ روی ماه کلیک کنید تا پروژه‌های دارای پرداخت را ببینید.',
        'خواب پول مطالبات روزشمار و بدون سود مرکب برآورد می‌شود؛ نرخ سالانه‌ی دلخواه را وارد و اعمال کنید.',
        'روش‌های پرداخت، مجموع دریافتی را بر اساس روش دسته‌بندی می‌کنند؛ فهرست مطالبات به پرونده‌ی هر پروژه می‌برد.',
        'برای ثبت یا اصلاح رویداد مالی یا برنامه‌ریزی قسط، پرونده‌ی پروژه را باز کنید و بخش مالی را به‌کار ببرید.',
        'اگر شاخص‌ها تازه نیستند، «به‌روزرسانی» را بزنید.'
      ]
    }
  }
  if (pathname === '/reports') {
    return {
      title: 'گزارش‌گیری و خروجی',
      steps: [
        'ابتدا تاریخ شروع و پایان را انتخاب کنید؛ برای گزارش همه‌ی دوره، محدودیت تاریخ را پاک کنید.',
        'وضعیت پروژه را برای محدودکردن نتایج مشخص کنید؛ شاخص‌ها و جدول با فیلترهای جاری محاسبه می‌شوند.',
        'از خروجی CSV برای ادامه‌ی کار در صفحه‌گسترده استفاده کنید یا چاپ مرورگر را برای ذخیره‌ی PDF به‌کار ببرید.',
        'اگر تعداد نتایج زیاد باشد، جدول ممکن است فقط بخشی از ردیف‌ها را نشان دهد؛ خروجی CSV داده‌های کامل گزارش فیلترشده را دربرمی‌گیرد.'
      ]
    }
  }
  if (pathname === '/office-expenses') {
    return {
      title: 'هزینه‌های دفتر',
      steps: [
        'در ثبت هزینه، دسته، مبلغ و تاریخ را وارد کنید؛ توضیح کوتاه به شناسایی هزینه در تاریخچه کمک می‌کند.',
        'تاریخ با تقویم شمسی وارد می‌شود و مبلغ‌ها به تومان هستند.',
        'شاخص‌های بالای صفحه جمع هزینه‌ها و مبلغ ماه جاری را نشان می‌دهند.',
        'در تاریخچه، ردیف‌های قدیمی را مرور یا هزینه‌ی ثبت‌شده را حذف کنید؛ پیش از حذف، دسته و مبلغ را بررسی کنید.'
      ]
    }
  }
  return {
    title: 'تنظیمات برنامه',
    steps: [
      'کارت‌های بالا نسخه‌ی برنامه، اجرای خودکار، آخرین پشتیبان و تعرفه‌ی پیش‌فرض را خلاصه می‌کنند.',
      'هر بخش را با دکمه‌ی عنوان باز کنید؛ آیکن راهنما کنار عنوان، توضیح همان بخش را نشان می‌دهد.',
      'تغییر تعرفه‌ی پیش‌فرض بر محاسبه‌های بعدی اثر می‌گذارد؛ نسخه‌ی سال جدید را ابتدا بسازید و قواعد آن را بررسی کنید.',
      'پیش از بازیابی یا بازنشانی اطلاعات، یک نسخه‌ی پشتیبان تهیه کنید و مسیر فایل را بررسی کنید.',
      'در «گزارش خطا و کارکرد» آخرین خطاهای فنی را ببینید یا برای عیب‌یابی خروجی بگیرید؛ گزارش محلی است و قبل از ارسال باید محتوایش را بازبینی کنید.'
    ]
  }
}

interface AppShellProps {
  onLock: () => Promise<string | null>
}

export function AppShell({ onLock }: AppShellProps): JSX.Element {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => window.api.onAppNavigate((path) => navigate(path)), [navigate])
  useEffect(() => {
    const onError = (event: ErrorEvent): void => {
      void window.api.writeClientErrorLog(`${event.message}\n${event.error instanceof Error ? event.error.stack ?? '' : ''}`)
    }
    const onUnhandledRejection = (event: PromiseRejectionEvent): void => {
      const reason = event.reason
      void window.api.writeClientErrorLog(reason instanceof Error ? reason.stack ?? reason.message : String(reason))
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return
      const destinations: Record<string, string> = {
        KeyD: '/dashboard',
        KeyP: '/projects',
        KeyN: '/projects/new',
        KeyR: '/reminders'
      }
      const destination = destinations[event.code]
      if (!destination) return
      event.preventDefault()
      navigate(destination)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])
  return (
    <div
      dir="rtl"
      className="app-shell relative flex h-screen overflow-hidden bg-[#0b1018] text-neutral-100"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="app-shell-glow app-shell-glow-one" />
        <div className="app-shell-glow app-shell-glow-two" />
      </div>
      <Sidebar onLock={onLock} />
      <FloatingCalculator />
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[linear-gradient(180deg,rgba(10,13,19,0.96),rgba(9,11,17,0.98))]">
        <header className="z-10 flex min-h-[56px] flex-shrink-0 items-center justify-between gap-3 border-b border-white/5 bg-[#0c1017]/70 px-4 backdrop-blur-xl sm:px-6">
          <PageGuide guide={getPageGuide(pathname)} />
          <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
            <GlobalSearch />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5 xl:px-6">
          <div className="app-content-inner mx-auto w-full max-w-[1480px]">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
