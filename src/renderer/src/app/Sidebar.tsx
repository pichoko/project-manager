import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Briefcase,
  Wallet,
  BarChart3,
  Receipt,
  Settings,
  Bell,
  Github,
  LockKeyhole,
  PanelRightClose,
  PanelRightOpen,
  type LucideIcon
} from 'lucide-react'
import appLogo from '../../../../build/icon.png'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { to: '/reminders', label: 'یادآورها', icon: Bell },
  { to: '/projects', label: 'پروژه‌ها', icon: Briefcase },
  { to: '/payments', label: 'پرداخت‌ها', icon: Wallet },
  { to: '/reports', label: 'گزارش‌ها', icon: BarChart3 },
  { to: '/office-expenses', label: 'هزینه‌های دفتر', icon: Receipt },
  { to: '/settings', label: 'تنظیمات', icon: Settings }
]

interface SidebarProps {
  onLock: () => Promise<string | null>
}

export function Sidebar({ onLock }: SidebarProps): JSX.Element {
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('manageOS.sidebar-collapsed') === 'true'
  )
  const [lockError, setLockError] = useState<string | null>(null)

  const toggleCollapsed = (): void => {
    const nextCollapsed = !collapsed
    setCollapsed(nextCollapsed)
    localStorage.setItem('manageOS.sidebar-collapsed', String(nextCollapsed))
  }

  const handleLock = async (): Promise<void> => {
    const error = await onLock()
    setLockError(error)
  }

  return (
    <aside
      className={`flex flex-shrink-0 flex-col border-l border-white/5 bg-[linear-gradient(180deg,rgba(10,12,17,0.72),rgba(10,12,17,0.86))] px-3 py-5 backdrop-blur-xl transition-[width] duration-200 ${
        collapsed ? 'w-[76px]' : 'w-[250px]'
      }`}
    >
      <div
        className={`mb-6 flex min-h-11 items-center ${
          collapsed ? 'flex-col gap-3' : 'justify-between gap-2 px-1'
        }`}
      >
        <div className={`flex min-w-0 items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <img
            src={appLogo}
            alt="manageOS"
            className="h-10 w-10 flex-shrink-0 object-contain"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-neutral-100">manageOS</p>
              <p className="mt-0.5 truncate text-[10px] tracking-wide text-neutral-500">مدیریت پروژه</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری'}
          title={collapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری'}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-900 hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70"
        >
          {collapsed ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}
        </button>
      </div>

      <nav aria-label="بخش‌های برنامه" className="flex flex-col gap-0.5">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            title={collapsed ? label : undefined}
            aria-label={collapsed ? label : undefined}
            className={({ isActive }) =>
              `group relative flex items-center rounded-xl py-2.5 text-[13px] font-medium transition-all duration-150 ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3'
              } ${
                isActive
                  ? 'bg-brand-500/10 text-brand-100 shadow-[inset_0_0_0_1px_rgba(116,166,255,0.15)]'
                  : 'text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-100'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute inset-y-2 right-0 w-[3px] rounded-full bg-brand-400" />
                )}
                <Icon
                  size={17}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  className={isActive ? 'text-brand-300' : 'text-neutral-500 transition-colors group-hover:text-neutral-300'}
                />
                {!collapsed && label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto border-t border-white/[0.06] pt-3">
        <a
          href="https://github.com/pichoko/project-manager"
          target="_blank"
          rel="noreferrer"
          title={collapsed ? 'مخزن پروژه در GitHub' : undefined}
          aria-label="باز کردن مخزن پروژه در GitHub"
          className={`mb-1 flex w-full items-center rounded-xl py-2.5 text-[12px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/60 ${
            collapsed ? 'justify-center px-0' : 'gap-3 px-3'
          }`}
        >
          <Github size={17} className="shrink-0 text-neutral-500" />
          {!collapsed && 'پروژه در GitHub'}
        </a>
        <button
          type="button"
          onClick={() => void handleLock()}
          title={collapsed ? 'قفل برنامه' : undefined}
          aria-label="قفل برنامه و خروج از نشست"
          className={`flex w-full items-center rounded-xl py-2.5 text-[12px] font-medium text-neutral-400 transition-colors hover:bg-rose-400/[0.07] hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60 ${
            collapsed ? 'justify-center px-0' : 'gap-3 px-3'
          }`}
        >
          <LockKeyhole size={17} className="shrink-0 text-neutral-500" />
          {!collapsed && 'قفل برنامه'}
        </button>
        {lockError && (
          <p role="alert" className={`mt-2 text-[10px] leading-5 text-rose-300 ${collapsed ? 'text-center' : 'px-2'}`}>
            {lockError}
          </p>
        )}
        <div
          title="اطلاعات پروژه‌ها به‌صورت محلی روی دستگاه شما نگهداری می‌شود."
          className={`flex items-center gap-2 pt-4 text-[10px] text-neutral-600 ${collapsed ? 'justify-center' : 'px-2'}`}
        >
          <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-500/70" />
          {!collapsed && 'ذخیره‌سازی محلی'}
        </div>
      </div>
    </aside>
  )
}
