import { app } from 'electron'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'

const maxLogSize = 2 * 1024 * 1024
const logFileName = 'manageos.log'
const originalConsoleError = console.error.bind(console)

function getLogPath(): string {
  return join(app.getPath('logs'), logFileName)
}

function serialize(value: unknown): string {
  if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function appendLog(level: 'INFO' | 'ERROR', message: string): void {
  try {
    const filePath = getLogPath()
    mkdirSync(app.getPath('logs'), { recursive: true })
    if (existsSync(filePath) && statSync(filePath).size >= maxLogSize) {
      const previousFilePath = `${filePath}.1`
      if (existsSync(previousFilePath)) unlinkSync(previousFilePath)
      renameSync(filePath, previousFilePath)
    }
    appendFileSync(filePath, `${new Date().toISOString()} [${level}] ${message}\n`, 'utf8')
  } catch (error) {
    originalConsoleError('Unable to write application log:', error)
  }
}

export function logApplicationInfo(message: string): void {
  appendLog('INFO', message.slice(0, 12000))
}

export function initializeAppLogger(): void {
  console.error = (...args: unknown[]): void => {
    appendLog('ERROR', args.map(serialize).join(' ').slice(0, 12000))
    originalConsoleError(...args)
  }
}

export function readApplicationLogs(): string {
  const logPath = getLogPath()
  if (!existsSync(logPath)) return 'هنوز خطایی ثبت نشده است.'
  const rotatedPath = `${logPath}.1`
  const rotatedLines = existsSync(rotatedPath) ? readFileSync(rotatedPath, 'utf8').trimEnd().split(/\r?\n/) : []
  const activeLines = readFileSync(logPath, 'utf8').trimEnd().split(/\r?\n/)
  const lines = [...rotatedLines, ...activeLines].filter(Boolean)
  return lines.slice(-500).join('\n')
}

export function logRendererError(message: string): void {
  appendLog('ERROR', `Renderer: ${message.slice(0, 12000)}`)
}

export function exportApplicationLogs(destinationPath: string): void {
  const logPath = getLogPath()
  const rotatedPath = `${logPath}.1`
  const contents = [
    ...(existsSync(rotatedPath) ? [readFileSync(rotatedPath, 'utf8')] : []),
    ...(existsSync(logPath) ? [readFileSync(logPath, 'utf8')] : [])
  ].join('')
  writeFileSync(destinationPath, contents, 'utf8')
}

export function getApplicationLogPath(): string {
  return getLogPath()
}
