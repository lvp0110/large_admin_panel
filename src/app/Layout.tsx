import { NavLink, Outlet } from 'react-router'
import { NAV_GROUPS } from '../modules/registry'
import { useAuth } from '../shared/auth/AuthProvider'
import { userDisplayName } from '../shared/auth/types'

export function Layout() {
  const auth = useAuth()
  const name = auth.user ? userDisplayName(auth.user) : ''

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <strong>Админка</strong>
          <span>CRM и калькулятор АГ</span>
        </div>
        <nav>
          {NAV_GROUPS.map((group) => (
            <div key={group.id} className="nav-group">
              <p>{group.title}</p>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/notifications'}
                  className={({ isActive }) => (isActive ? 'active' : '')}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <strong>{name}</strong>
          <span>{auth.user?.email}</span>
          <button type="button" className="ghost" disabled={auth.busy} onClick={() => void auth.logout()}>
            Выйти
          </button>
        </div>
      </aside>
      <div className="main">
        <Outlet />
      </div>
    </div>
  )
}
