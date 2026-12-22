import { Navigate, Route, Routes } from 'react-router'
import { ForbiddenPage } from './app/ForbiddenPage'
import { Layout } from './app/Layout'
import { LoginPage } from './app/LoginPage'
import { PlaceholderPage } from './modules/coworker-catalog/PlaceholderPage'
import { NotificationsPage } from './modules/crm-notifications/NotificationsPage'
import { AuthProvider, useAuth } from './shared/auth/AuthProvider'
import { isAdmin } from './shared/auth/types'

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}

function AppRoutes() {
  const auth = useAuth()

  if (auth.status === 'loading') {
    return (
      <main className="login-screen">
        <p className="muted">Проверяем сессию…</p>
      </main>
    )
  }

  if (!auth.user) return <LoginPage />
  if (!isAdmin(auth.user)) return <ForbiddenPage />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/notifications" replace />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="coworker/constructions" element={<PlaceholderPage title="Конструкции" />} />
        <Route path="coworker/materials" element={<PlaceholderPage title="Материалы" />} />
        <Route path="coworker/regions" element={<PlaceholderPage title="Регионы" />} />
        <Route path="*" element={<Navigate to="/notifications" replace />} />
      </Route>
    </Routes>
  )
}
