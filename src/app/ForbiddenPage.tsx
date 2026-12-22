import { useAuth } from '../shared/auth/AuthProvider'
import { userDisplayName } from '../shared/auth/types'

export function ForbiddenPage() {
  const auth = useAuth()
  const name = auth.user ? userDisplayName(auth.user) : ''

  return (
    <main className="login-screen">
      <section className="login-card">
        <p className="eyebrow">Доступ закрыт</p>
        <h1>Недостаточно прав</h1>
        <p className="muted">
          {name ? `${name}, эта` : 'Эта'} панель доступна только пользователям с ролью admin.
        </p>
        <button type="button" className="primary" disabled={auth.busy} onClick={() => void auth.logout()}>
          Выйти
        </button>
      </section>
    </main>
  )
}
