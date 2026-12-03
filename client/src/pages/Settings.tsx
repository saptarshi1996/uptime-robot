import { useOutletContext } from 'react-router-dom'
import type { User } from '../api/auth'

export function Settings() {
  const user = useOutletContext<User>()
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p className="page-sub">Your account and where alerts are sent.</p></div></div>
      <section className="panel">
        <div className="stat-label">Alerts</div>
        <p className="step">Alerts will be sent to {user.email}{user.verified ? ' (verified)' : ' (not verified)'}.</p>
        <p className="hint">Alerts are not built yet.</p>
      </section>
    </>
  )
}
