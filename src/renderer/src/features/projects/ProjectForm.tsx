import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@renderer/shared/ui/Button'
import { Input } from '@renderer/shared/ui/Input'
import { Select } from '@renderer/shared/ui/Select'
import { Card } from '@renderer/shared/ui/Card'
import { InlineQuestion } from '@renderer/shared/ui/InlineQuestion'
import { ArrowLeft, FolderOpen, MapPinned, Save, Trash2, UserRound, Wrench, X } from 'lucide-react'
import type { ProjectRecord, ProjectTemplateRecord, SettingItem } from '@renderer/env'

const projectSchema = z.object({
  ownerName: z.string().min(1, 'نام مالک الزامی است'),
  projectNumber: z.string().min(1, 'شماره پرونده الزامی است'),
  projectName: z.string().optional(),
  phoneNumber: z.string().optional(),
  city: z.string().optional(),
  referrerName: z.string().optional(),
  renovationCode: z.string().optional(),
  projectCode: z.string().optional(),
  checkerName: z.string().optional(),
  folderPath: z.string().optional(),
  initialArea: z.string().optional(),
  floorCount: z.string().optional(),
  frameTypeId: z.string().optional(),
  description: z.string().optional()
})

type ProjectFormValues = z.infer<typeof projectSchema>

interface ProjectFormProps {
  /** اگه پر باشه، فرم در حالت ویرایش یک پروژه‌ی موجوده؛ در غیر این صورت ساخت پروژه‌ی جدید */
  project?: ProjectRecord
  onSaved: (projectId?: string) => void
  onCancel: () => void
}

export function ProjectForm({ project, onSaved, onCancel }: ProjectFormProps): JSX.Element {
  const isEditMode = Boolean(project)
  const [frameTypes, setFrameTypes] = useState<SettingItem[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const [pathPickerError, setPathPickerError] = useState<string | null>(null)
  const [activePathPicker, setActivePathPicker] = useState<'file' | 'folder' | null>(null)
  const [pathSelectionType, setPathSelectionType] = useState<'file' | 'folder'>('file')
  const [templates, setTemplates] = useState<ProjectTemplateRecord[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [pendingDeleteTemplateId, setPendingDeleteTemplateId] = useState<string | null>(null)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [activeStep, setActiveStep] = useState(0)
  const formSteps = [
    { title: 'مشخصات پرونده', description: 'نام مالک و شماره پرونده' },
    { title: 'اطلاعات تکمیلی', description: 'تماس و مشخصات فنی' },
    { title: 'فایل و توضیحات', description: 'موارد اختیاری' }
  ]

  const {
    register,
    handleSubmit,
    trigger,
    setValue,
    formState: { errors, isSubmitting, isDirty }
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: project
      ? {
          ownerName: project.ownerName,
          projectNumber: project.projectNumber,
          projectName: project.projectName ?? '',
          phoneNumber: project.phoneNumber ?? '',
          city: project.city ?? '',
          referrerName: project.referrerName ?? '',
          renovationCode: project.renovationCode ?? '',
          projectCode: project.projectCode ?? '',
          checkerName: project.checkerName ?? '',
          folderPath: project.folderPath ?? '',
          initialArea: project.initialArea != null ? String(project.initialArea) : '',
          floorCount: project.floorCount != null ? String(project.floorCount) : '',
          frameTypeId: project.frameTypeId ?? '',
          description: project.description ?? ''
        }
      : undefined
  })

  useEffect(() => {
    let active = true
    const loadFormOptions = async (): Promise<void> => {
      const frameResponse = await window.api.listSettings('frameType')
      if (!active) return
      if (frameResponse.ok && frameResponse.data) setFrameTypes(frameResponse.data)
      else setTemplateError(frameResponse.error?.message ?? 'بارگذاری انواع سازه ناموفق بود.')
      if (!isEditMode) {
        const templateResponse = await window.api.listProjectTemplates()
        if (!active) return
        if (templateResponse.ok && templateResponse.data) setTemplates(templateResponse.data)
        else setTemplateError(templateResponse.error?.message ?? 'بارگذاری قالب‌های پروژه ناموفق بود.')
      }
    }
    void loadFormOptions().catch((cause: unknown) => {
      if (active) setTemplateError(cause instanceof Error ? cause.message : 'بارگذاری گزینه‌های فرم ناموفق بود.')
    })
    return () => {
      active = false
    }
  }, [isEditMode])

  const applyTemplate = (template: ProjectTemplateRecord): void => {
    setValue('city', template.city ?? '', { shouldDirty: true })
    setValue('frameTypeId', template.frameTypeId && frameTypes.some((item) => item.id === template.frameTypeId) ? template.frameTypeId : '', { shouldDirty: true })
    setValue('initialArea', template.initialArea == null ? '' : String(template.initialArea), { shouldDirty: true })
    setValue('floorCount', template.floorCount == null ? '' : String(template.floorCount), { shouldDirty: true })
    setSelectedTemplateId(template.id)
    setTemplateError(null)
  }

  const handleDeleteTemplate = async (): Promise<void> => {
    const template = templates.find((item) => item.id === selectedTemplateId)
    if (!template) return
    try {
      const response = await window.api.deleteProjectTemplate(template.id)
      if (!response.ok) {
        setTemplateError(response.error?.message ?? 'حذف قالب ناموفق بود.')
        return
      }
      setTemplates((current) => current.filter((item) => item.id !== template.id))
      setSelectedTemplateId('')
      setPendingDeleteTemplateId(null)
    } catch (cause) {
      setTemplateError(cause instanceof Error ? cause.message : 'حذف قالب ناموفق بود.')
    }
  }

  const requestClose = (): void => {
    if (isSubmitting) return
    if (isDirty) {
      setDiscardConfirmOpen(true)
      return
    }
    onCancel()
  }
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (discardConfirmOpen) setDiscardConfirmOpen(false)
        else requestClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [discardConfirmOpen, isDirty, isSubmitting])

  const onSubmit = handleSubmit(async (values) => {
    if (!isEditMode && activeStep < formSteps.length - 1) return
    setServerError(null)
    const payload = {
      ...values,
      initialArea: values.initialArea ? Number(values.initialArea) : undefined,
      floorCount: values.floorCount ? Number(values.floorCount) : undefined
    }
    try {
      if (isEditMode) {
        const response = await window.api.updateProject(project!.id, payload)
        if (!response.ok) {
          setServerError(response.error?.message ?? 'خطای ناشناخته رخ داد')
          return
        }
        onSaved(project!.id)
      } else {
        const response = await window.api.createProject(payload)
        if (!response.ok || !response.data) {
          setServerError(response.error?.message ?? 'ساخت پروژه انجام نشد.')
          return
        }
        onSaved(response.data.id)
      }
    } catch (cause) {
      setServerError(cause instanceof Error ? cause.message : 'ذخیره‌ی پروژه ناموفق بود.')
    }
  })

  const goToNextStep = async (): Promise<void> => {
    if (activeStep === 0) {
      const isValid = await trigger(['ownerName', 'projectNumber'])
      if (!isValid) return
    }
    setActiveStep((current) => Math.min(current + 1, formSteps.length - 1))
  }

  const handlePickPath = async (): Promise<void> => {
    const pickerType = pathSelectionType
    setPathPickerError(null)
    setActivePathPicker(pickerType)
    try {
      const picked = pickerType === 'file' ? await window.api.pickFile() : await window.api.pickFolder()
      if (picked) setValue('folderPath', picked, { shouldDirty: true })
    } catch (error) {
      console.error(`Unable to open the project ${pickerType} picker:`, error)
      const reason = error instanceof Error ? error.message : String(error)
      const target = pickerType === 'file' ? 'فایل' : 'پوشه'
      setPathPickerError(`باز کردن پنجره‌ی انتخاب ${target} ناموفق بود: ${reason}`)
    } finally {
      setActivePathPicker(null)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-0 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-form-title"
        className="relative flex h-full w-full max-w-5xl flex-col overflow-hidden border border-neutral-700/80 bg-neutral-950 shadow-2xl shadow-black/50 sm:h-[min(900px,calc(100vh-32px))] sm:rounded-2xl"
        dir="rtl"
      >
      <header className="flex flex-shrink-0 items-center justify-between border-b border-neutral-800 px-4 py-3.5 sm:px-6">
        <div>
          <h1 id="project-form-title" className="text-base font-bold text-neutral-100">{isEditMode ? 'ویرایش پروژه' : 'ثبت پروژه‌ی جدید'}</h1>
          <p className="mt-1 text-xs text-neutral-500">
            {isEditMode ? 'مشخصات پرونده را اصلاح کنید.' : `مرحله ${activeStep + 1} از ${formSteps.length} · ${formSteps[activeStep].description}`}
          </p>
        </div>
        <button type="button" onClick={requestClose} disabled={isSubmitting} aria-label="بستن فرم" className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-neutral-100 disabled:opacity-50">
          <X size={18} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
      {!isEditMode && (
        <nav aria-label="مراحل ثبت پروژه" className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {formSteps.map((step, index) => (
            <button
              key={step.title}
              type="button"
              aria-current={activeStep === index ? 'step' : undefined}
              disabled={index > activeStep}
              onClick={() => setActiveStep(index)}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition-colors disabled:cursor-not-allowed ${
                activeStep === index
                  ? 'border-brand-400/40 bg-brand-400/[0.08]'
                  : index < activeStep
                    ? 'border-neutral-700 bg-neutral-900/60 hover:border-neutral-600'
                    : 'border-neutral-800/70 bg-neutral-950/40 opacity-60'
              }`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                activeStep === index ? 'bg-brand-400/15 text-brand-200' : 'bg-neutral-800 text-neutral-400'
              }`}>
                {index + 1}
              </span>
              <span>
                <span className="block text-xs font-semibold text-neutral-200">{step.title}</span>
                <span className="mt-0.5 block text-[10px] text-neutral-500">{step.description}</span>
              </span>
            </button>
          ))}
        </nav>
      )}

      {!isEditMode && activeStep === 1 && templates.length > 0 && (
        <Card className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-neutral-100">شروع از قالب</h2>
            <p className="mt-1 text-xs text-neutral-500">قالب فقط مشخصات فنی عمومی را وارد می‌کند؛ اطلاعات مالک و شماره پرونده وارد نمی‌شوند.</p>
          </div>
          <div className="flex gap-2">
            <Select
              aria-label="قالب پروژه"
              value={selectedTemplateId}
              onChange={(event) => {
                const template = templates.find((item) => item.id === event.target.value)
                if (template) applyTemplate(template)
                else setSelectedTemplateId('')
              }}
            >
              <option value="">انتخاب قالب...</option>
              {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </Select>
            {selectedTemplateId && (
              <Button type="button" variant="danger" className="px-3" onClick={() => setPendingDeleteTemplateId(selectedTemplateId)} aria-label="حذف قالب انتخاب‌شده">
                <Trash2 size={15} />
              </Button>
            )}
          </div>
          {pendingDeleteTemplateId === selectedTemplateId && (
            <InlineQuestion
              title="حذف قالب؟"
              description={`قالب «${templates.find((item) => item.id === selectedTemplateId)?.name ?? ''}» حذف شود؟`}
              tone="red"
            >
              <Button type="button" variant="danger" onClick={() => void handleDeleteTemplate()}>حذف قالب</Button>
              <Button type="button" variant="secondary" onClick={() => setPendingDeleteTemplateId(null)}>انصراف</Button>
            </InlineQuestion>
          )}
          {templateError && <p role="alert" className="text-xs text-red-300">{templateError}</p>}
        </Card>
      )}
      {!isEditMode && activeStep === 1 && templates.length === 0 && templateError && (
        <p role="alert" className="text-xs text-red-300">{templateError}</p>
      )}
      <form id="project-form" onSubmit={onSubmit} className="space-y-3">
        {(isEditMode || activeStep === 0) && <section className="rounded-2xl border border-brand-400/20 bg-gradient-to-br from-brand-400/[0.055] to-neutral-900/50 p-4">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-400/10 text-brand-300"><UserRound size={15} /></span>
            <div>
              <h2 className="text-sm font-semibold text-neutral-100">اطلاعات اصلی</h2>
              <p className="mt-0.5 text-[11px] text-neutral-500">نام مالک و شماره پرونده الزامی است</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-neutral-400">نام مالک *</label>
              <Input {...register('ownerName')} autoFocus={isEditMode || activeStep === 0} />
              {errors.ownerName && <p className="mt-1 text-xs text-red-400">{errors.ownerName.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs text-neutral-400">شماره پرونده *</label>
              <Input {...register('projectNumber')} placeholder="مثلاً 1405-032" />
              {errors.projectNumber && (
                <p className="mt-1 text-xs text-red-400">{errors.projectNumber.message}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-neutral-400">نام پروژه</label>
              <Input {...register('projectName')} />
            </div>
          </div>
        </section>}

        {(isEditMode || activeStep === 1) && <>
        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/35 p-4">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300"><MapPinned size={15} /></span>
            <div>
              <h2 className="text-sm font-semibold text-neutral-100">اطلاعات تماس</h2>
              <p className="mt-0.5 text-[11px] text-neutral-500">اختیاری</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-neutral-400">شماره تماس</label>
              <Input {...register('phoneNumber')} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-neutral-400">شهر</label>
              <Input {...register('city')} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-neutral-400">ارجاع‌دهنده</label>
              <Input {...register('referrerName')} placeholder="مثلاً معرفی‌شده توسط..." />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/35 p-4">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-400/10 text-violet-300"><Wrench size={15} /></span>
            <div>
              <h2 className="text-sm font-semibold text-neutral-100">مشخصات فنی و کدها</h2>
              <p className="mt-0.5 text-[11px] text-neutral-500">برای محاسبه‌ی تعرفه، متراژ و تعداد طبقات را وارد کنید</p>
            </div>
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-neutral-400">کد پروژه</label>
                <Input {...register('projectCode')} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-400">کد نوسازی</label>
                <Input {...register('renovationCode')} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-neutral-400">متراژ (متر مربع)</label>
                <Input type="number" step="0.01" {...register('initialArea')} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-400">تعداد طبقات (سقف)</label>
                <Input type="number" {...register('floorCount')} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-400">نوع اسکلت</label>
                <Select {...register('frameTypeId')}>
                  <option value="">— انتخاب نشده —</option>
                  {frameTypes.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            {isEditMode && (
              <div>
                <label className="mb-1 block text-xs text-neutral-400">چکر</label>
                <Input {...register('checkerName')} placeholder="نام چکر" />
              </div>
            )}
          </div>
        </section>
        </>}

        {(isEditMode || activeStep === 2) && <section className="rounded-2xl border border-neutral-800 bg-neutral-900/35 p-4">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/10 text-amber-300"><FolderOpen size={15} /></span>
            <div>
              <h2 className="text-sm font-semibold text-neutral-100">فایل و توضیحات</h2>
              <p className="mt-0.5 text-[11px] text-neutral-500">اختیاری</p>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs text-neutral-400">مسیر فایل یا پوشه‌ی پروژه</label>
              <div className="flex flex-wrap gap-2">
                <Input {...register('folderPath')} placeholder="مسیر فایل یا پوشه" dir="ltr" className="min-w-0 flex-1" />
                <Select
                  aria-label="نوع مسیر برای انتخاب"
                  value={pathSelectionType}
                  onChange={(event) => setPathSelectionType(event.target.value as 'file' | 'folder')}
                  disabled={activePathPicker !== null}
                >
                  <option value="file">فایل</option>
                  <option value="folder">پوشه</option>
                </Select>
                <Button type="button" variant="secondary" onClick={() => void handlePickPath()} disabled={activePathPicker !== null}>
                  <FolderOpen size={15} />
                  {activePathPicker ? 'در حال بازکردن...' : 'انتخاب مسیر'}
                </Button>
              </div>
              {pathPickerError && <p role="alert" className="mt-2 text-xs text-red-300">{pathPickerError}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs text-neutral-400">توضیحات</label>
              <textarea
                {...register('description')}
                rows={3}
                className="w-full rounded-xl border border-neutral-700/80 bg-neutral-950/70 px-3.5 py-2 text-sm text-neutral-100 transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/15"
              />
            </div>
          </div>
        </section>}

        {serverError && <p className="text-sm text-red-400">{serverError}</p>}
      </form>
      </div>

      <footer className="flex flex-shrink-0 items-center justify-between gap-3 border-t border-neutral-800 bg-neutral-950/95 px-4 py-3 backdrop-blur sm:px-6">
        <p className="hidden text-xs text-neutral-500 sm:block">
          {Object.keys(errors).length > 0 ? 'فیلدهای مشخص‌شده را بررسی کنید.' : 'فیلدهای دارای * الزامی هستند.'}
        </p>
        <div className="flex w-full justify-end gap-2 sm:w-auto">
          <Button type="button" variant="secondary" onClick={requestClose} disabled={isSubmitting}>انصراف</Button>
          {!isEditMode && activeStep > 0 && (
            <Button type="button" variant="secondary" onClick={() => setActiveStep((current) => current - 1)}>
              بازگشت
            </Button>
          )}
          {!isEditMode && activeStep < formSteps.length - 1 ? (
            <Button type="button" onClick={() => void goToNextStep()}>
              ادامه
              <ArrowLeft size={15} />
            </Button>
          ) : (
            <Button type="submit" form="project-form" disabled={isSubmitting}>
              <Save size={15} />
              {isSubmitting ? 'در حال ذخیره...' : isEditMode ? 'ذخیره تغییرات' : 'ثبت پروژه'}
            </Button>
          )}
        </div>
      </footer>

      {discardConfirmOpen && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-4">
          <div role="alertdialog" aria-modal="true" aria-labelledby="discard-project-title" className="w-full max-w-sm rounded-2xl border border-neutral-700 bg-neutral-900 p-5 shadow-2xl">
            <h2 id="discard-project-title" className="text-sm font-bold text-neutral-100">تغییرات ذخیره نشده‌اند</h2>
            <p className="mt-2 text-xs leading-5 text-neutral-400">اگر خارج شوید، تغییرهایی که وارد کرده‌اید از بین می‌روند.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDiscardConfirmOpen(false)}>ادامه‌ی ویرایش</Button>
              <Button type="button" variant="danger" onClick={onCancel}>خروج بدون ذخیره</Button>
            </div>
          </div>
        </div>
      )}
      </section>
    </div>,
    document.body
  )
}
