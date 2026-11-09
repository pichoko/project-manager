import { useState, type ChangeEvent } from 'react'
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react'
import { Button } from '@renderer/shared/ui/Button'
import { Card } from '@renderer/shared/ui/Card'
import type { ApiResult } from '@renderer/env'

type ProjectImportRow = {
  projectNumber: string
  ownerName: string
  projectName?: string
  phoneNumber?: string
  city?: string
  projectCode?: string
  renovationCode?: string
  referrerName?: string
  checkerName?: string
  initialArea?: number
  floorCount?: number
  description?: string
}

interface ParsedImport {
  rows: ProjectImportRow[]
  errors: string[]
}

const templateCsv = [
  'شماره پرونده,نام مالک,نام پروژه,شماره تماس,شهر,کد پروژه,کد نوسازی,ارجاع‌دهنده,چکر,متراژ,تعداد طبقات,توضیحات',
  '1405-001,نام نمونه,پروژه نمونه,09120000000,تهران,,,,,120,4,'
].join('\r\n')

export function ProjectCsvImport({ onImported }: { onImported: () => void }): JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState<ParsedImport | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const downloadTemplate = (): void => {
    const blob = new Blob([`\uFEFF${templateCsv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'manageos-project-import-template.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setParsed(null)
      setErrors(['حجم فایل CSV نباید بیشتر از ۵ مگابایت باشد.'])
      return
    }
    setFileName(file.name)
    setErrors([])
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '')
      setParsed(parseProjectCsv(text))
    } catch (cause) {
      setParsed(null)
      setErrors([cause instanceof Error ? cause.message : 'خواندن فایل CSV ناموفق بود.'])
    }
  }

  const importRows = async (): Promise<void> => {
    if (!parsed || parsed.rows.length === 0 || parsed.errors.length > 0) return
    setBusy(true)
    setErrors([])
    const failures: string[] = []
    let imported = 0
    for (const [index, row] of parsed.rows.entries()) {
      try {
        const response: ApiResult<{ id: string }> = await window.api.createProject(row)
        if (!response.ok) {
          failures.push(`ردیف ${index + 2}: ${response.error?.message ?? 'ثبت پروژه ناموفق بود.'}`)
        } else {
          imported += 1
        }
      } catch (cause) {
        failures.push(`ردیف ${index + 2}: ${cause instanceof Error ? cause.message : 'ثبت پروژه ناموفق بود.'}`)
      }
    }
    setBusy(false)
    setErrors(failures)
    if (imported > 0) onImported()
    if (failures.length === 0) {
      setOpen(false)
      setParsed(null)
      setFileName('')
    } else {
      setErrors((current) => [`${imported.toLocaleString('fa-IR')} پروژه ثبت شد؛ ${failures.length.toLocaleString('fa-IR')} ردیف ناموفق بود.`, ...current])
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Upload size={15} />
        ورود گروهی CSV
      </Button>
    )
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) setOpen(false)
      }}
    >
      <Card role="dialog" aria-modal="true" aria-labelledby="csv-import-title" className="w-full max-w-2xl space-y-4 border-neutral-700 bg-neutral-950">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="csv-import-title" className="flex items-center gap-2 text-base font-bold text-neutral-100">
              <FileSpreadsheet size={18} className="text-emerald-300" />
              ورود گروهی پروژه‌ها
            </h2>
            <p className="mt-1 text-xs leading-5 text-neutral-500">
              فایل CSV را می‌توانید از Excel با گزینه‌ی «CSV UTF-8» ذخیره کنید. حداکثر ۵۰۰ ردیف در هر نوبت.
            </p>
          </div>
          <button type="button" disabled={busy} onClick={() => setOpen(false)} aria-label="بستن" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200 disabled:opacity-40">
            <X size={17} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-3.5 text-sm font-semibold text-white hover:bg-brand-500">
            <Upload size={15} />
            انتخاب فایل CSV
            <input type="file" accept=".csv,text/csv" disabled={busy} onChange={(event) => void handleFile(event)} className="sr-only" />
          </label>
          <Button type="button" variant="secondary" className="py-2" onClick={downloadTemplate}>
            <Download size={14} />
            دریافت نمونه
          </Button>
          {fileName && <span className="min-w-0 truncate text-xs text-neutral-400">{fileName}</span>}
        </div>

        {parsed && (
          <div className="space-y-3">
            <p className="text-xs text-neutral-300">
              {parsed.rows.length.toLocaleString('fa-IR')} ردیف آماده‌ی ورود
              {parsed.errors.length > 0 && ` · ${parsed.errors.length.toLocaleString('fa-IR')} خطای اعتبارسنجی`}
            </p>
            {parsed.errors.length > 0 && (
              <ul className="max-h-36 space-y-1 overflow-y-auto rounded-xl bg-red-400/5 p-3 text-xs text-red-300">
                {parsed.errors.slice(0, 20).map((error) => <li key={error}>{error}</li>)}
              </ul>
            )}
            {parsed.rows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-neutral-800">
                <table className="w-full min-w-[450px] text-right text-xs">
                  <thead className="bg-neutral-900 text-neutral-500"><tr><th className="px-3 py-2">شماره پرونده</th><th className="px-3 py-2">مالک</th><th className="px-3 py-2">پروژه</th></tr></thead>
                  <tbody>
                    {parsed.rows.slice(0, 5).map((row) => <tr key={row.projectNumber} className="border-t border-neutral-800"><td className="px-3 py-2 text-emerald-300">{row.projectNumber}</td><td className="px-3 py-2">{row.ownerName}</td><td className="px-3 py-2 text-neutral-400">{row.projectName || '—'}</td></tr>)}
                  </tbody>
                </table>
                {parsed.rows.length > 5 && <p className="px-3 py-2 text-[11px] text-neutral-500">پنج ردیف اول از {parsed.rows.length.toLocaleString('fa-IR')} ردیف</p>}
              </div>
            )}
          </div>
        )}

        {errors.length > 0 && (
          <ul role="alert" className="max-h-32 space-y-1 overflow-y-auto rounded-xl bg-red-400/5 p-3 text-xs text-red-300">
            {errors.map((error) => <li key={error}>{error}</li>)}
          </ul>
        )}

        <div className="flex justify-end gap-2 border-t border-neutral-800 pt-3">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>انصراف</Button>
          <Button type="button" disabled={busy || !parsed || parsed.rows.length === 0 || parsed.errors.length > 0} onClick={() => void importRows()}>
            {busy ? 'در حال ثبت پروژه‌ها...' : 'ثبت پروژه‌ها'}
          </Button>
        </div>
      </Card>
    </div>
  )
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"' && cell.length === 0) {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (quoted) throw new Error('ساختار فایل CSV ناقص است؛ یکی از کوتیشن‌ها بسته نشده.')
  row.push(cell)
  if (row.some((value) => value.trim())) rows.push(row)
  return rows
}

function normalizeHeader(value: string): string {
  return value.trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLocaleLowerCase()
}

function parseProjectCsv(text: string): ParsedImport {
  const sourceRows = parseCsv(text)
  if (sourceRows.length < 2) return { rows: [], errors: ['فایل باید شامل سطر عنوان و دست‌کم یک پروژه باشد.'] }
  if (sourceRows.length > 501) return { rows: [], errors: ['در هر بار حداکثر ۵۰۰ پروژه قابل ورود است.'] }

  const headerAliases: Record<string, keyof ProjectImportRow> = {
    'شماره پرونده': 'projectNumber', projectnumber: 'projectNumber',
    'نام مالک': 'ownerName', ownername: 'ownerName',
    'نام پروژه': 'projectName', projectname: 'projectName',
    'شماره تماس': 'phoneNumber', phonenumber: 'phoneNumber',
    'شهر': 'city', city: 'city',
    'کد پروژه': 'projectCode', projectcode: 'projectCode',
    'کد نوسازی': 'renovationCode', renovationcode: 'renovationCode',
    'ارجاع دهنده': 'referrerName', 'ارجاع‌دهنده': 'referrerName', referrername: 'referrerName',
    'چکر': 'checkerName', checkername: 'checkerName',
    'متراژ': 'initialArea', 'متراژ متر مربع': 'initialArea', initialarea: 'initialArea',
    'تعداد طبقات': 'floorCount', floorcount: 'floorCount',
    'توضیحات': 'description', description: 'description'
  }
  const headers = sourceRows[0].map((header) => headerAliases[normalizeHeader(header)])
  const numberColumn = headers.indexOf('projectNumber')
  const ownerColumn = headers.indexOf('ownerName')
  const errors: string[] = []
  if (numberColumn < 0 || ownerColumn < 0) {
    return { rows: [], errors: ['ستون‌های «شماره پرونده» و «نام مالک» باید در سطر اول وجود داشته باشند.'] }
  }

  const result: ProjectImportRow[] = []
  const seen = new Set<string>()
  for (const [index, values] of sourceRows.slice(1).entries()) {
    const line = index + 2
    const record: Record<string, string> = {}
    headers.forEach((field, column) => {
      if (field) record[field] = values[column]?.trim() ?? ''
    })
    const projectNumber = record.projectNumber?.trim()
    const ownerName = record.ownerName?.trim()
    if (!projectNumber || !ownerName) {
      errors.push(`ردیف ${line}: شماره پرونده و نام مالک الزامی است.`)
      continue
    }
    if (seen.has(projectNumber)) {
      errors.push(`ردیف ${line}: شماره پرونده «${projectNumber}» بیش از یک‌بار در فایل آمده است.`)
      continue
    }
    seen.add(projectNumber)
    const area = record.initialArea ? Number(record.initialArea.replace(/,/g, '')) : undefined
    const floors = record.floorCount ? Number(record.floorCount) : undefined
    if ((area !== undefined && (!Number.isFinite(area) || area <= 0)) || (floors !== undefined && (!Number.isInteger(floors) || floors <= 0))) {
      errors.push(`ردیف ${line}: متراژ و تعداد طبقات باید عدد مثبت باشند.`)
      continue
    }
    result.push({
      projectNumber,
      ownerName,
      projectName: record.projectName || undefined,
      phoneNumber: record.phoneNumber || undefined,
      city: record.city || undefined,
      projectCode: record.projectCode || undefined,
      renovationCode: record.renovationCode || undefined,
      referrerName: record.referrerName || undefined,
      checkerName: record.checkerName || undefined,
      initialArea: area,
      floorCount: floors,
      description: record.description || undefined
    })
  }
  return { rows: result, errors }
}
