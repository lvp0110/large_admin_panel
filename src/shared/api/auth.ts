import { ApiError, apiRequest } from './client'
import type { AuthUser } from '../auth/types'

type LoginResponse = {
  user?: AuthUser
}

async function readUser(data: unknown): Promise<AuthUser> {
  if (data && typeof data === 'object' && 'user' in data) {
    const nested = (data as LoginResponse).user
    if (nested) return nested
  }
  return data as AuthUser
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const body = JSON.stringify({ email, password })
  try {
    return await readUser(await apiRequest<LoginResponse | AuthUser>('/auth/login', { method: 'POST', body }))
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
      return await readUser(await apiRequest<LoginResponse | AuthUser>('/login', { method: 'POST', body }))
    }
    throw error
  }
}

export async function loadSession(): Promise<AuthUser | null> {
  try {
    return await readUser(await apiRequest<unknown>('/auth/session'))
  } catch {
    return null
  }
}

export async function logout(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST' })
  } catch {
    /* cookie already gone */
  }
}
