import { useOutletContext } from 'react-router-dom'
import type { User } from '../api/auth'

export function Settings() {
  const user = useOutletContext<User>()
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p className="page-sub">Your account and where alerts are sent.</p></div></div>
      <section className="panel">
        <div className="stat-label">Alerts</div>
        {user.verified ? (
          <p className="step">Down and recovery emails are sent to {user.email}.</p>
        ) : (
          <p className="step">No alerts are sent until {user.email} is verified.</p>
        )}
        <p className="hint">An alert is sent when a monitor fails 3 checks in a row, and again when it recovers.</p>
      </section>
    </>
  )
}
