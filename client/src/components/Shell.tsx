import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Breadcrumbs } from './Breadcrumbs'

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)
const pulse = 'M3 12h4l3-8 4 16 3-8h4'

export function Shell() {
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 800)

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
          <Link to="/login" style={{ color: '#fff' }}>Log out</Link>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
