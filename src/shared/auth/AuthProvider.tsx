import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError } from '../api/client'
import { loadSession, login as loginRequest, logout as logoutRequest } from '../api/auth'
import type { AuthUser } from './types'

type AuthStatus = 'loading' | 'ready'

type AuthContextValue = {
  user: AuthUser | null
  status: AuthStatus
  busy: boolean
  error: string
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void loadSession().then((session) => {
      if (!active) return
      setUser(session)
      setStatus('ready')
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('auth:unauthorized', onUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setBusy(true)
    setError('')
    try {
      const next = await loginRequest(email, password)
      setUser(next)
    } catch (err) {
      setUser(null)
      if (err instanceof ApiError && err.status !== 0) {
        setError('Неверный email или пароль')
      } else {
        setError(err instanceof Error ? err.message : 'Не удалось войти')
      }
      throw err
    } finally {
      setBusy(false)
    }
  }, [])

  const logout = useCallback(async () => {
    setBusy(true)
    try {
      await logoutRequest()
      setUser(null)
    } finally {
      setBusy(false)
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, busy, error, login, logout }),
    [user, status, busy, error, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
