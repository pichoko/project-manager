import { randomUUID } from 'crypto'
import { app, dialog, shell } from 'electron'
import { existsSync, mkdirSync, statSync, copyFileSync, unlinkSync } from 'fs'
import { basename, extname, join, resolve, sep } from 'path'
import { and, eq } from 'drizzle-orm'
import { getDatabase } from '../database/client'
import { attachments, projects } from '../database/schema'
import { logApplicationInfo } from './appLogger'

const MAX_ATTACHMENT_SIZE = 100 * 1024 * 1024
const attachmentRoot = (): string => join(app.getPath('userData'), 'project-attachments')

export function listProjectAttachments(projectId: string) {
  return getDatabase()
    .select({
      id: attachments.id,
      projectId: attachments.projectId,
      fileName: attachments.fileName,
      fileType: attachments.fileType,
      fileSize: attachments.fileSize,
      createdAt: attachments.createdAt
    })
    .from(attachments)
    .where(eq(attachments.projectId, projectId))
    .all()
}

export async function addProjectAttachment(projectId: string) {
  const db = getDatabase()
  const project = db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).get()
  if (!project) throw new Error('پروژه یافت نشد.')

  const result = await dialog.showOpenDialog({
    title: 'انتخاب فایل پیوست پروژه',
    properties: ['openFile', 'multiSelections']
  })
  if (result.canceled || result.filePaths.length === 0) return []

  const selectedFiles = result.filePaths.map((sourcePath) => {
    const sourceStat = statSync(sourcePath)
    if (!sourceStat.isFile()) throw new Error('فقط فایل‌های معمولی قابل پیوست هستند.')
    if (sourceStat.size > MAX_ATTACHMENT_SIZE) {
      throw new Error(`حجم فایل «${basename(sourcePath)}» بیشتر از ۱۰۰ مگابایت است.`)
    }
    return { sourcePath, sourceStat, safeName: basename(sourcePath).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 180) }
  })

  const projectDirectory = join(attachmentRoot(), projectId)
  mkdirSync(projectDirectory, { recursive: true })
  const now = new Date().toISOString()
  const staged = selectedFiles.map(({ sourcePath, sourceStat, safeName }) => {
    const id = randomUUID()
    return {
      id,
      projectId,
      destinationPath: join(projectDirectory, `${id}${extname(safeName)}`),
      sourcePath,
      sourceStat,
      safeName
    }
  })
  try {
    for (const item of staged) copyFileSync(item.sourcePath, item.destinationPath)
    db.transaction((tx) => {
      for (const item of staged) {
        tx.insert(attachments)
          .values({
            id: item.id,
            projectId,
            filePath: item.destinationPath,
            fileName: item.safeName,
            fileType: extname(item.safeName).slice(1).toLowerCase() || null,
            fileSize: item.sourceStat.size,
            createdAt: now
          })
          .run()
      }
    })
  } catch (error) {
    for (const item of staged) {
      if (existsSync(item.destinationPath)) unlinkSync(item.destinationPath)
    }
    throw error
  }
  return staged.map((item) => item.id)
}

export async function openProjectAttachment(id: string): Promise<void> {
  const attachment = getDatabase()
    .select()
    .from(attachments)
    .where(eq(attachments.id, id))
    .get()
  if (!attachment) throw new Error('فایل پیوست یافت نشد.')
  if (!existsSync(attachment.filePath)) throw new Error('فایل پیوست روی دستگاه پیدا نشد.')
  logApplicationInfo(
    `Opening project attachment: id=${attachment.id}, type=${attachment.fileType ?? 'unknown'}, size=${attachment.fileSize ?? 'unknown'}`
  )
  const error = await shell.openPath(attachment.filePath)
  if (error) throw new Error(error)
  logApplicationInfo(`Project attachment handoff completed: id=${attachment.id}`)
}

export async function deleteProjectAttachment(id: string): Promise<void> {
  const db = getDatabase()
  const attachment = db
    .select()
    .from(attachments)
    .where(eq(attachments.id, id))
    .get()
  if (!attachment) throw new Error('فایل پیوست یافت نشد.')

  const root = resolve(attachmentRoot())
  const filePath = resolve(attachment.filePath)
  if (!filePath.startsWith(`${root}${sep}`)) {
    throw new Error('مسیر فایل خارج از پوشه‌ی امن پیوست‌ها است.')
  }

  db.delete(attachments).where(and(eq(attachments.id, id), eq(attachments.projectId, attachment.projectId))).run()
  if (existsSync(filePath)) unlinkSync(filePath)
}

export function removeProjectAttachmentFiles(filePaths: string[]): void {
  const root = resolve(attachmentRoot())
  const safePaths = filePaths.map((path) => {
    const filePath = resolve(path)
    if (!filePath.startsWith(`${root}${sep}`)) {
      throw new Error('مسیر فایل خارج از پوشه‌ی امن پیوست‌ها است.')
    }
    return filePath
  })

  for (const filePath of safePaths) {
    if (existsSync(filePath)) unlinkSync(filePath)
  }
}
