import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '@renderer/app/AppShell'
import { AccessGate } from '@renderer/app/AccessGate'
import { DashboardPage } from '@renderer/features/dashboard/DashboardPage'
import { ProjectsPage } from '@renderer/features/projects/ProjectsPage'
import { ProjectsNewPage } from '@renderer/features/projects/ProjectsNewPage'
import { ProjectDetailPage } from '@renderer/features/projects/ProjectDetailPage'
import { ProjectEditPage } from '@renderer/features/projects/ProjectEditPage'
import { ReportsPage } from '@renderer/features/reports/ReportsPage'
import { SettingsPage } from '@renderer/features/settings/SettingsPage'
import { OfficeExpensesPage } from '@renderer/features/office-expenses/OfficeExpensesPage'
import { RemindersPage } from '@renderer/features/reminders/RemindersPage'
import { PaymentsPage } from '@renderer/features/finance/PaymentsPage'

function App(): JSX.Element {
  const [access, setAccess] = useState<'checking' | 'locked' | 'unlocked'>('checking')
  const [accessError, setAccessError] = useState<string | null>(null)
  const [pinLength, setPinLength] = useState<number | null>(null)

  const checkAccess = async (): Promise<void> => {
    setAccess('checking')
    setAccessError(null)
    try {
      const response = await window.api.getAccessPinStatus()
      if (!response.ok || !response.data) {
        setAccessError(response.error?.message ?? 'بررسی وضعیت رمز برنامه ناموفق بود.')
        return
      }
      setPinLength(response.data.pinLength)
      setAccess(response.data.pinConfigured ? 'locked' : 'unlocked')
    } catch (cause) {
      setAccessError(cause instanceof Error ? cause.message : 'بررسی وضعیت رمز برنامه ناموفق بود.')
    }
  }

  useEffect(() => {
    void checkAccess()
  }, [])

  useEffect(() => window.api.onAccessLocked((length) => {
    setPinLength(length)
    setAccessError(null)
    setAccess('locked')
  }), [])

  const lockApp = async (): Promise<string | null> => {
    try {
      const response = await window.api.lockAccess()
      if (!response.ok || !response.data) {
        return response.error?.message ?? 'قفل‌کردن برنامه ناموفق بود.'
      }
      setPinLength(response.data.pinLength)
      setAccessError(null)
      setAccess('locked')
      return null
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'قفل‌کردن برنامه ناموفق بود.'
    }
  }

  if (access === 'checking' || accessError) {
    return (
      <AccessGate
        pinLength={pinLength}
        checking={access === 'checking'}
        error={accessError}
        onRetry={() => void checkAccess()}
      />
    )
  }
  if (access === 'locked') {
    return <AccessGate pinLength={pinLength} onUnlock={() => setAccess('unlocked')} />
  }

  return (
    <Routes>
      <Route element={<AppShell onLock={lockApp} />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/new" element={<ProjectsNewPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/projects/:id/edit" element={<ProjectEditPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/office-expenses" element={<OfficeExpensesPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  )
}

export default App
