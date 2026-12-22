export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type Envelope<T> = {
  code?: number
  data?: T
  error?: string
}

const READ_TIMEOUT_MS = 15_000
const WRITE_TIMEOUT_MS = 30_000

function readCookie(name: string): string {
  const prefix = `${name}=`
  for (const part of document.cookie ? document.cookie.split('; ') : []) {
    if (part.startsWith(prefix)) return decodeURIComponent(part.slice(prefix.length))
  }
  return ''
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function statusFallback(status: number): string {
  if (status === 401) return 'Сессия истекла. Войдите снова.'
  if (status === 403) return 'Недостаточно прав для этого действия.'
  if (status === 404) return 'Метод API не найден.'
  if (status === 503) return 'Сервис временно недоступен.'
  return `Ошибка API ${status}`
}

function bindSignal(parent: AbortSignal | undefined, ms: number) {
  const controller = new AbortController()
  let didTimeout = false
  const timer = setTimeout(() => {
    didTimeout = true
    controller.abort()
  }, ms)
  const onAbort = () => controller.abort()
  if (parent) {
    if (parent.aborted) controller.abort()
    else parent.addEventListener('abort', onAbort)
  }
  return {
    signal: controller.signal,
    finish: () => {
      clearTimeout(timer)
      parent?.removeEventListener('abort', onAbort)
    },
    timedOut: () => didTimeout,
  }
}

let refreshInFlight: Promise<boolean> | null = null

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null
  const type = response.headers.get('content-type') || ''
  if (!type.includes('application/json')) return null
  try {
    return await response.json()
  } catch {
    return null
  }
}

function errorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback
  const row = body as Record<string, unknown>
  if (typeof row.error === 'string' && row.error.trim()) return row.error
  if (typeof row.message === 'string' && row.message.trim()) return row.message
  return fallback
}

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    const csrf = readCookie('csrf_token')
    if (!csrf) return false
    const timed = bindSignal(undefined, READ_TIMEOUT_MS)
    try {
      const response = await fetch('/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          accept: 'application/json',
          'X-CSRF-Token': csrf,
        },
        signal: timed.signal,
      })
      return response.ok
    } catch {
      return false
    } finally {
      timed.finish()
    }
  })()
  try {
    return await refreshInFlight
  } finally {
    refreshInFlight = null
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('accept')) headers.set('accept', 'application/json')
  const method = (init.method || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD' && !headers.has('X-CSRF-Token')) {
    const csrf = readCookie('csrf_token')
    if (csrf) headers.set('X-CSRF-Token', csrf)
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  const timeoutMs = method === 'GET' || method === 'HEAD' ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS
  const timed = bindSignal(init.signal ?? undefined, timeoutMs)
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: 'include',
      signal: timed.signal,
    })
  } catch (error) {
    if (timed.timedOut()) throw new ApiError(`Сервис не ответил за ${Math.round(timeoutMs / 1000)} секунд`, 0)
    throw error
  } finally {
    timed.finish()
  }

  if (
    response.status === 401 &&
    !retried &&
    path !== '/auth/refresh' &&
    path !== '/login' &&
    path !== '/auth/login' &&
    !init.signal?.aborted
  ) {
    if (await refreshSession()) return apiRequest<T>(path, init, true)
  }

  const body = await parseBody(response)
  if (!response.ok) {
    throw new ApiError(errorMessage(body, statusFallback(response.status)), response.status)
  }

  if (response.status === 204) return undefined as T
  if (body && typeof body === 'object' && 'data' in body) {
    return (body as Envelope<T>).data as T
  }
  return body as T
}

export function asList(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (!data || typeof data !== 'object') return []
  const row = data as Record<string, unknown>
  for (const key of ['data', 'items', 'values', 'options', 'results']) {
    if (Array.isArray(row[key])) return row[key] as unknown[]
  }
  return []
}
