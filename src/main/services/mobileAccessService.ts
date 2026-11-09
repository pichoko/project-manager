import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http'
import { randomBytes } from 'crypto'
import { existsSync, readFileSync, statSync } from 'fs'
import { extname, join, normalize } from 'path'
import { getDashboardData } from './dashboardService'
import { getPaymentsAnalytics } from './financialService'
import { verifyMobileAccessPin } from './authService'

const MOBILE_PORT = 43157
const SESSION_IDLE_MS = 30 * 60 * 1000
const SESSION_COOKIE = 'project_manager_mobile'
const rendererDirectory = join(__dirname, '../renderer')
const publicMobileAssets: Record<string, { fileName: string; contentType: string }> = {
  '/manifest.webmanifest': { fileName: 'manifest.webmanifest', contentType: 'application/manifest+json; charset=utf-8' },
  '/sw.js': { fileName: 'sw.js', contentType: 'text/javascript; charset=utf-8' },
  '/mobile-icon-192.png': { fileName: 'mobile-icon-192.png', contentType: 'image/png' },
  '/mobile-icon-512.png': { fileName: 'mobile-icon-512.png', contentType: 'image/png' }
}

interface MobileSession {
  lastActivity: number
}

let server: Server | null = null
const sessions = new Map<string, MobileSession>()

function setSecurityHeaders(response: ServerResponse): void {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('X-Frame-Options', 'DENY')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"
  )
}

function sendJson(response: ServerResponse, statusCode: number, body: unknown): void {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

function getCookie(request: IncomingMessage, name: string): string | null {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(';')) {
    const [key, ...valueParts] = part.trim().split('=')
    if (key === name) return valueParts.join('=') || null
  }
  return null
}

function expireSessions(now = Date.now()): void {
  for (const [token, session] of sessions) {
    if (now - session.lastActivity > SESSION_IDLE_MS) sessions.delete(token)
  }
}

function getAuthenticatedSession(request: IncomingMessage): string | null {
  expireSessions()
  const token = getCookie(request, SESSION_COOKIE)
  const session = token ? sessions.get(token) : undefined
  if (!token || !session) return null
  session.lastActivity = Date.now()
  return token
}

function validateSameOrigin(request: IncomingMessage): boolean {
  const originHeader = request.headers.origin
  const hostHeader = request.headers.host
  if (!originHeader || !hostHeader) return false
  try {
    return new URL(originHeader).host.toLowerCase() === hostHeader.toLowerCase()
  } catch {
    return false
  }
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let totalBytes = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buffer.length
    if (totalBytes > 2048) throw new Error('درخواست بیش از اندازه بزرگ است.')
    chunks.push(buffer)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function serveMobileAsset(pathname: string, response: ServerResponse): boolean {
  const publicAsset = publicMobileAssets[pathname]
  if (publicAsset) {
    const filePath = join(rendererDirectory, publicAsset.fileName)
    if (!existsSync(filePath) || !statSync(filePath).isFile()) return false
    const headers: Record<string, string> = { 'Content-Type': publicAsset.contentType }
    if (pathname === '/sw.js') headers['Service-Worker-Allowed'] = '/'
    response.writeHead(200, headers)
    response.end(readFileSync(filePath))
    return true
  }

  const relativePath = pathname === '/' ? 'mobile.html' : pathname.slice(1)
  const filePath = normalize(join(rendererDirectory, relativePath))
  const assetsRoot = normalize(join(rendererDirectory, 'assets'))
  if (pathname !== '/' && !filePath.startsWith(`${assetsRoot}\\`)) return false
  if (pathname !== '/' && !['.js', '.css', '.svg', '.png', '.woff', '.woff2'].includes(extname(filePath))) return false
  if (!existsSync(filePath) || !statSync(filePath).isFile()) return false

  const contentType = extname(filePath) === '.html'
    ? 'text/html; charset=utf-8'
    : extname(filePath) === '.js'
      ? 'text/javascript; charset=utf-8'
      : extname(filePath) === '.css'
        ? 'text/css; charset=utf-8'
        : extname(filePath) === '.svg'
          ? 'image/svg+xml'
          : extname(filePath) === '.woff2'
            ? 'font/woff2'
            : extname(filePath) === '.woff'
              ? 'font/woff'
              : 'image/png'
  response.writeHead(200, { 'Content-Type': contentType })
  response.end(readFileSync(filePath))
  return true
}

async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  setSecurityHeaders(response)
  const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`)
  const pathname = requestUrl.pathname

  if (
    request.method === 'GET' &&
    (pathname === '/' || pathname.startsWith('/assets/') || pathname in publicMobileAssets)
  ) {
    if (!serveMobileAsset(pathname, response)) sendJson(response, 404, { error: 'یافت نشد.' })
    return
  }

  if (request.method === 'POST' && !validateSameOrigin(request)) {
    sendJson(response, 403, { error: 'درخواست از مبدأ مجاز ارسال نشده است.' })
    return
  }

  if (request.method === 'POST' && pathname === '/api/mobile/login') {
    let body: unknown
    try {
      body = await readJsonBody(request)
    } catch {
      sendJson(response, 400, { error: 'درخواست ورود معتبر نیست.' })
      return
    }
    const pin = typeof body === 'object' && body !== null && 'pin' in body
      ? (body as { pin?: unknown }).pin
      : null
    if (typeof pin !== 'string' || !/^\d{6,12}$/.test(pin)) {
      sendJson(response, 400, { error: 'رمز باید بین ۶ تا ۱۲ رقم باشد.' })
      return
    }
    const result = verifyMobileAccessPin(pin)
    if (!result.ok) {
      sendJson(response, 401, { error: result.message ?? 'ورود ناموفق بود.' })
      return
    }
    expireSessions()
    if (sessions.size >= 4) {
      sendJson(response, 429, { error: 'تعداد نشست‌های موبایل فعال به حد مجاز رسیده است.' })
      return
    }
    const token = randomBytes(32).toString('base64url')
    sessions.set(token, { lastActivity: Date.now() })
    response.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`
    )
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === 'POST' && pathname === '/api/mobile/logout') {
    const token = getCookie(request, SESSION_COOKIE)
    if (token) sessions.delete(token)
    response.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`)
    sendJson(response, 200, { ok: true })
    return
  }

  if (
    request.method === 'GET' && pathname.startsWith('/api/mobile/') &&
    !getAuthenticatedSession(request)
  ) {
    sendJson(response, 401, { error: 'نشست ورود منقضی شده است.' })
    return
  }

  if (request.method === 'POST' && pathname === '/api/mobile/heartbeat') {
    if (!getAuthenticatedSession(request)) {
      sendJson(response, 401, { error: 'نشست ورود منقضی شده است.' })
      return
    }
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === 'GET' && pathname === '/api/mobile/dashboard') {
    try {
      const data = getDashboardData()
      sendJson(response, 200, {
        totalProjects: data.totalProjects,
        activeProjects: data.activeProjects,
        archivedProjects: data.archivedProjects,
        totalContractAmount: data.totalContractAmount,
        totalReceived: data.totalReceived,
        netReceived: data.netReceived,
        totalBalance: data.totalBalance,
        projectsWithBalanceCount: data.projectsWithBalanceCount,
        projectsNeedingAttention: data.projectsNeedingAttention.slice(0, 5),
        upcomingReminders: data.upcomingReminders.slice(0, 5).map((reminder) => ({
          id: reminder.id,
          title: reminder.title,
          dueDate: reminder.dueDate,
          projectNumber: reminder.projectNumber
        }))
      })
    } catch (error) {
      console.error('Unable to load mobile dashboard:', error)
      sendJson(response, 500, { error: 'دریافت اطلاعات داشبورد ناموفق بود.' })
    }
    return
  }

  if (request.method === 'GET' && pathname === '/api/mobile/payments') {
    try {
      const data = getPaymentsAnalytics()
      sendJson(response, 200, {
        totalReceived: data.totalReceived,
        totalRefunded: data.totalRefunded,
        stamperFeesPaid: data.stamperFeesPaid,
        netReceived: data.netReceived,
        projectBalance: data.projectBalance,
        yearlyNetReceived: data.yearlyNetReceived,
        monthly: data.monthly,
        paymentMethods: data.paymentMethods.slice(0, 8),
        refundsByProject: data.refundsByProject,
        outstandingByReferrer: data.outstandingByReferrer.slice(0, 8).map((group) => ({
          referrerName: group.referrerName,
          balance: group.balance,
          projectCount: group.projectCount,
          projects: group.projects.slice(0, 5)
        }))
      })
    } catch (error) {
      console.error('Unable to load mobile payment summary:', error)
      sendJson(response, 500, { error: 'دریافت اطلاعات پرداخت‌ها ناموفق بود.' })
    }
    return
  }

  sendJson(response, 404, { error: 'یافت نشد.' })
}

export function startMobileAccessServer(): void {
  if (server) return
  server = createServer((request, response) => {
    void handleRequest(request, response).catch((error: unknown) => {
      console.error('Mobile access request failed:', error)
      if (!response.headersSent) sendJson(response, 500, { error: 'درخواست ناموفق بود.' })
      else response.destroy()
    })
  })
  server.on('error', (error) => {
    console.error('Unable to start the mobile access server:', error)
    server = null
  })
  server.listen(MOBILE_PORT, '127.0.0.1', () => {
    console.info(`Mobile read-only service listening on 127.0.0.1:${MOBILE_PORT}`)
  })
}

export function stopMobileAccessServer(): void {
  sessions.clear()
  if (!server) return
  server.close((error) => {
    if (error) console.error('Unable to stop the mobile access server:', error)
  })
  server = null
}

export function revokeMobileSessions(): void {
  sessions.clear()
}
