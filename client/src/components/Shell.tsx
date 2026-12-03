import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ApiError, auth, type User } from '../api/auth'
import { Breadcrumbs } from './Breadcrumbs'

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)
const pulse = 'M3 12h4l3-8 4 16 3-8h4'

export function Shell() {
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 800)
  // undefined while loading, null when not logged in.
  const [user, setUser] = useState<User | null>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    auth.me().then(setUser, (e: ApiError) => (e.status === 401 ? setUser(null) : setError(e.message)))
  }, [])

  const logout = () => auth.logout().then(() => navigate('/login'), (e: Error) => setNotice(e.message))
  const resend = (email: string) => auth.resend({ email }).then((r) => setNotice(r.message), (e: Error) => setNotice(e.message))

  if (error) return <p className="hint err content" role="alert">{error}</p>
  if (user === undefined) return <p className="hint content" role="status">Loading…</p>
  if (user === null) return <Navigate to="/login" replace />

  return (
    <div className={collapsed ? 'app collapsed' : 'app'}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">{icon(pulse)}</span>
          <span className="lbl">Uptime Robot</span>
        </div>
        <nav>
          <NavLink to="/" end className="nav-item" aria-label="Monitors">
            {icon(pulse)}
            <span className="lbl">Monitors</span>
          </NavLink>
          <NavLink to="/settings" className="nav-item" aria-label="Settings">
            {icon('M4 7h16M4 17h16M9 4v6M15 14v6')}
            <span className="lbl">Settings</span>
          </NavLink>
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn" aria-label="Toggle sidebar" onClick={() => setCollapsed(!collapsed)}>
            {icon('M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM9 4v16')}
          </button>
          <Breadcrumbs />
          <span className="spacer" />
          <button className="link-btn" onClick={logout}>Log out</button>
        </header>
        <main className="content">
          {!user.verified && (
            <section className="panel" role="status">
              <p className="step">Verify your email to add monitors and receive alerts.</p>
              <button className="link-btn" onClick={() => resend(user.email)}>Resend verification email</button>
            </section>
          )}
          {notice && <p className="hint" role="status">{notice}</p>}
          <Outlet context={user} />
        </main>
      </div>
    </div>
  )
}
