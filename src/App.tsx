import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { ForbiddenPage } from './app/ForbiddenPage'
import { Layout } from './app/Layout'
import { LoginPage } from './app/LoginPage'
import { NotificationsPage } from './modules/crm-notifications/NotificationsPage'
import { AuthProvider, useAuth } from './shared/auth/AuthProvider'
import { isAdmin } from './shared/auth/types'

const loadCoworkerAdmin = () => import('./modules/coworker-catalog/components/AdminPage.jsx')
const AdminPage = lazy(() => loadCoworkerAdmin().then((module) => ({ default: module.default })))
const AdminMaterialPage = lazy(() => loadCoworkerAdmin().then((module) => ({ default: module.AdminMaterialPage })))

function CoworkerFallback() {
  return (
    <div className="coworker-fallback">
      <p>Загружаем раздел…</p>
    </div>
  )
}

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
        <Route
          path="coworker/constructions"
          element={
            <Suspense fallback={<CoworkerFallback />}>
              <AdminPage listKey="constructions" />
            </Suspense>
          }
        />
        <Route
          path="coworker/materials"
          element={
            <Suspense fallback={<CoworkerFallback />}>
              <AdminPage listKey="materials" />
            </Suspense>
          }
        />
        <Route
          path="coworker/materials/:code"
          element={
            <Suspense fallback={<CoworkerFallback />}>
              <AdminMaterialPage />
            </Suspense>
          }
        />
        <Route
          path="coworker/regions"
          element={
            <Suspense fallback={<CoworkerFallback />}>
              <AdminPage listKey="regions" />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/notifications" replace />} />
      </Route>
    </Routes>
  )
}
