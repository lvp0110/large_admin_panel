const READ_TIMEOUT_MS = 15_000

export function readCookie(name: string): string {
  const prefix = `${name}=`
  for (const part of document.cookie ? document.cookie.split('; ') : []) {
    if (part.startsWith(prefix)) return decodeURIComponent(part.slice(prefix.length))
  }
  return ''
}

export function dispatchUnauthorized(): void {
  window.dispatchEvent(new CustomEvent('auth:unauthorized'))
}

let refreshInFlight: Promise<boolean> | null = null

export async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    const csrf = readCookie('csrf_token')
    if (!csrf) return false
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), READ_TIMEOUT_MS)
    try {
      const response = await fetch('/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          accept: 'application/json',
          'X-CSRF-Token': csrf,
        },
        signal: controller.signal,
      })
      return response.ok
    } catch {
      return false
    } finally {
      window.clearTimeout(timer)
    }
  })()
  try {
    return await refreshInFlight
  } finally {
    refreshInFlight = null
  }
}
