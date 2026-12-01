import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Card } from '@renderer/shared/ui/Card'
import { Button } from '@renderer/shared/ui/Button'
import { DualDate } from '@renderer/shared/ui/DualDate'
import { InlineQuestion } from '@renderer/shared/ui/InlineQuestion'
import type { BackupFileInfo } from '@renderer/env'
import { Check, DatabaseBackup, ShieldAlert, Trash2, X } from 'lucide-react'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بایت`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`
}

export function BackupSettingsSection(): JSX.Element {
  const [backups, setBackups] = useState<BackupFileInfo[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [backupBeforeReset, setBackupBeforeReset] = useState(true)
  const [resetComplete, setResetComplete] = useState(false)
  const [pendingRestore, setPendingRestore] = useState<{ kind: 'file' } | { kind: 'auto'; fileName: string } | null>(null)

  const load = (): void => {
    window.api.listBackups().then((res) => {
      if (res.ok && res.data) setBackups(res.data)
    })
  }

  useEffect(load, [])

  const handleManualBackup = async (): Promise<void> => {
    setBusy(true)
    setMessage(null)
    setError(false)
    const res = await window.api.createManualBackup()
    setBusy(false)
    if (res.ok) {
      setMessage('بک‌آپ با موفقیت ذخیره شد.')
      load()
    } else {
      setMessage(res.error?.message ?? 'خطا در تهیه‌ی بک‌آپ')
      setError(true)
    }
  }

  const handleExport = async (): Promise<void> => {
    setBusy(true)
    setMessage(null)
    setError(false)
    const res = await window.api.exportBackupToFile()
    setBusy(false)
    if (res.ok && res.data) {
      setMessage(`ذخیره شد: ${res.data.path}`)
    } else if (res.error?.code !== 'CANCELED') {
      setMessage(res.error?.message ?? 'خطا در ذخیره‌ی بک‌آپ')
      setError(true)
    }
  }

  const confirmAndRestart = async (): Promise<void> => {
    alert('بازیابی انجام شد. برنامه الان دوباره باز می‌شه.')
    await window.api.relaunchApp()
  }

  const handleRestoreFromFile = async (): Promise<void> => {
    setPendingRestore(null)
    setBusy(true)
    setMessage(null)
    setError(false)
    const res = await window.api.restoreFromFile()
    setBusy(false)
    if (res.ok) {
      await confirmAndRestart()
    } else if (res.error?.code !== 'CANCELED') {
      setMessage(res.error?.message ?? 'خطا در بازیابی')
      setError(true)
    }
  }

  const handleRestoreAuto = async (fileName: string): Promise<void> => {
    setPendingRestore(null)
    setBusy(true)
    setMessage(null)
    setError(false)
    const res = await window.api.restoreFromAutoBackup(fileName)
    setBusy(false)
    if (res.ok) {
      await confirmAndRestart()
    } else {
      setMessage(res.error?.message ?? 'خطا در بازیابی')
      setError(true)
    }
  }

  const handleResetAll = async (): Promise<void> => {
    setBusy(true)
    setMessage(null)
    setError(false)
    try {
      const res = await window.api.resetAllData(backupBeforeReset)
      if (res.ok) {
        setResetComplete(true)
        return
      }
      setMessage(res.error?.message ?? 'خطا در پاک کردن اطلاعات')
      setError(true)
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'خطا در پاک کردن اطلاعات')
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
    <Card className="space-y-3">
      <h3 className="text-sm font-bold">پشتیبان‌گیری</h3>
      <p className="text-xs text-neutral-500">
        برنامه هر روز خودکار یک بک‌آپ می‌گیره (حداکثر ۳۰ نسخه‌ی آخر نگه داشته می‌شه). می‌تونید
        هر وقت دستی هم بک‌آپ بگیرید یا یک نسخه رو به‌عنوان فایل جدا ذخیره کنید.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button onClick={handleManualBackup} disabled={busy}>
          تهیه‌ی بک‌آپ الان
        </Button>
        <Button variant="secondary" onClick={handleExport} disabled={busy}>
          ذخیره به‌عنوان فایل...
        </Button>
        <Button variant="secondary" onClick={() => window.api.openBackupsFolder()}>
          نمایش پوشه‌ی بک‌آپ‌ها
        </Button>
        <Button variant="danger" onClick={() => setPendingRestore({ kind: 'file' })} disabled={busy}>
          بازیابی از فایل...
        </Button>
        <Button variant="danger" onClick={() => {
          setBackupBeforeReset(true)
          setResetComplete(false)
          setMessage(null)
          setError(false)
          setResetDialogOpen(true)
        }} disabled={busy}>
          پاک کردن کامل اطلاعات
        </Button>
      </div>

      {message && <p role={error ? 'alert' : 'status'} className={`text-xs ${error ? 'text-red-300' : 'text-emerald-300'}`}>{message}</p>}

      {pendingRestore && (
        <InlineQuestion
          title={pendingRestore.kind === 'file' ? 'بازیابی از فایل بک‌آپ؟' : 'بازیابی این نسخه؟'}
          description={pendingRestore.kind === 'file'
            ? 'اطلاعات فعلی با نسخه‌ی بک‌آپ جایگزین می‌شود؛ پیش از آن یک بک‌آپ ایمنی از وضعیت فعلی گرفته خواهد شد.'
            : `اطلاعات فعلی با نسخه‌ی «${pendingRestore.fileName}» جایگزین می‌شود.`}
          tone="red"
        >
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            onClick={() => void (pendingRestore.kind === 'file'
              ? handleRestoreFromFile()
              : handleRestoreAuto(pendingRestore.fileName))}
          >
            {busy ? 'در حال بازیابی...' : 'تأیید و بازیابی'}
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => setPendingRestore(null)}>
            انصراف
          </Button>
        </InlineQuestion>
      )}

      <div>
        <h4 className="mb-2 text-xs font-bold text-neutral-400">بک‌آپ‌های اخیر</h4>
        {backups.length === 0 ? (
          <p className="text-xs text-neutral-500">هنوز بک‌آپی گرفته نشده.</p>
        ) : (
          <ul className="max-h-52 space-y-1 overflow-y-auto">
            {backups.map((b) => (
              <li
                key={b.fileName}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-neutral-800/50"
              >
                <span className="text-neutral-400">
                  <DualDate date={b.createdAt.slice(0, 10)} /> · {formatSize(b.sizeBytes)}
                </span>
                <button
                  onClick={() => setPendingRestore({ kind: 'auto', fileName: b.fileName })}
                  className="text-emerald-400 hover:text-emerald-300"
                >
                  بازیابی
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
    {resetDialogOpen && createPortal(
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy && !resetComplete) setResetDialogOpen(false)
        }}
      >
        <section
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reset-data-title"
          aria-describedby="reset-data-description"
          className="w-full max-w-md overflow-hidden rounded-2xl border border-red-400/30 bg-neutral-950 shadow-2xl shadow-black/50"
          dir="rtl"
        >
          <header className="flex items-start gap-3 border-b border-neutral-800 px-5 py-4">
            <span className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${
              resetComplete ? 'bg-emerald-400/15 text-emerald-300' : 'bg-red-400/15 text-red-300'
            }`}>
              {resetComplete ? <Check size={19} /> : <ShieldAlert size={19} />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 id="reset-data-title" className="text-base font-bold text-neutral-100">
                {resetComplete ? 'اطلاعات پاک شد' : 'پاک کردن همه‌ی اطلاعات؟'}
              </h3>
              <p id="reset-data-description" className="mt-1 text-xs leading-5 text-neutral-400">
                {resetComplete
                  ? 'برای بارگذاری برنامه با اطلاعات تازه، آن را دوباره راه‌اندازی کنید.'
                  : 'این کار قابل بازگشت نیست و تمام اطلاعات ذخیره‌شده‌ی برنامه را حذف می‌کند.'}
              </p>
            </div>
            {!busy && !resetComplete && (
              <button
                type="button"
                onClick={() => setResetDialogOpen(false)}
                aria-label="بستن پنجره"
                className="rounded-lg p-1.5 text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-neutral-200"
              >
                <X size={17} />
              </button>
            )}
          </header>

          {!resetComplete ? (
            <>
              <div className="space-y-3 px-5 py-4">
                <div className="rounded-xl border border-red-400/25 bg-red-400/10 p-3.5">
                  <p className="text-xs font-semibold text-red-200">مواردی که حذف می‌شوند</p>
                  <p className="mt-1.5 text-xs leading-5 text-red-100/80">
                    پروژه‌ها، اطلاعات مالی، یادآورها، هزینه‌ها، تعرفه‌ها و فایل‌های پیوست.
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-800 bg-neutral-900/70 p-3.5 transition-colors hover:border-neutral-700">
                  <input
                    type="checkbox"
                    checked={backupBeforeReset}
                    onChange={(event) => setBackupBeforeReset(event.target.checked)}
                    disabled={busy}
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <span>
                    <span className="flex items-center gap-2 text-xs font-semibold text-neutral-200">
                      <DatabaseBackup size={14} className="text-emerald-300" />
                      پیش از حذف، نسخه‌ی پشتیبان بگیر
                    </span>
                    <span className="mt-1 block text-[11px] leading-5 text-neutral-500">
                      پیشنهاد می‌شود؛ نسخه در پوشه‌ی پشتیبان‌های برنامه ذخیره می‌شود.
                    </span>
                  </span>
                </label>

                {error && message && <p role="alert" className="text-xs text-red-300">{message}</p>}
              </div>
              <footer className="flex flex-wrap justify-end gap-2 border-t border-neutral-800 bg-neutral-900/45 px-5 py-3.5">
                <Button type="button" variant="secondary" onClick={() => setResetDialogOpen(false)} disabled={busy}>
                  انصراف
                </Button>
                <Button type="button" variant="danger" onClick={() => void handleResetAll()} disabled={busy}>
                  <Trash2 size={15} />
                  {busy ? 'در حال پاک‌کردن...' : 'پاک کردن همه‌ی اطلاعات'}
                </Button>
              </footer>
            </>
          ) : (
            <footer className="flex justify-end border-t border-neutral-800 bg-neutral-900/45 px-5 py-3.5">
              <Button type="button" onClick={() => void window.api.relaunchApp()}>
                راه‌اندازی مجدد برنامه
              </Button>
            </footer>
          )}
        </section>
      </div>,
      document.body
    )}
    </>
  )
}
