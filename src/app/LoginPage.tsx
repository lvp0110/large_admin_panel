import { useState, type FormEvent } from 'react'
import { useAuth } from '../shared/auth/AuthProvider'

export function LoginPage() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      await auth.login(email, password)
    } catch {
      /* error is stored in auth context */
    }
  }

  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={(event) => void submit(event)}>
        <p className="eyebrow">ConstrTodo</p>
        <h1>Единая админка</h1>
        <p className="muted">Войдите учётной записью администратора.</p>
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Пароль
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {auth.error ? <p className="form-error">{auth.error}</p> : null}
        <button type="submit" className="primary" disabled={auth.busy}>
          {auth.busy ? 'Входим…' : 'Войти'}
        </button>
      </form>
    </main>
  )
}
