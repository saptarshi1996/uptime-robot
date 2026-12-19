import { useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { User } from '../api/auth'
import { monitors as api, typeLabels, usePolled } from '../api/monitors'
import { MonitorDialog } from '../components/MonitorDialog'
import { PauseButton } from '../components/PauseButton'

// check, warning triangle and pause, each as one SVG path
const cards = [
  { status: 'UP', label: 'Up', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12l3 3 5-6' },
  { status: 'DOWN', label: 'Down', icon: 'M12 3 2 20h20zM12 10v4M12 17h.01' },
  { status: 'PAUSED', label: 'Paused', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM10 9v6M14 9v6' },
]

export function Monitors() {
  const { data, error, reload } = usePolled(api.list)
  const monitors = data ?? []
  const count = (status: string) => monitors.filter((m) => m.status === status).length
  const user = useOutletContext<User>()
  const [actionError, setActionError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState('')
  const shown = monitors.filter((m) => `${m.name} ${m.url}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <>
      <div className="page-head"><div><h1>Monitors</h1><p className="page-sub">The websites and APIs being watched, and whether they are up.</p></div></div>
      <div className="stats">
        {cards.map(({ status, label, icon }) => (
          <div className="panel stat" key={status}>
            <div>
              <div className="stat-label">{label}</div>
              <div className="stat-value">{count(status)}</div>
            </div>
            <span className={`stat-icon ${status}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
            </span>
          </div>
        ))}
      </div>
      <section className="panel flush">
        <div className="panel-head"><h2>All monitors</h2></div>
        <div className="toolbar">
          <input type="text" aria-label="Search monitors" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn-primary" disabled={!user.verified} onClick={() => dialog.current?.showModal()}>+ Add monitor</button>
        </div>
        {!user.verified && <p className="hint" role="status">Verify your email to add monitors.</p>}
        <div className="row row-head">
          <span>Monitor</span>
          <span>Status</span>
          <span className="extra">Uptime 24h</span>
          <span className="extra">Latency</span>
          <span>Action</span>
        </div>
        {shown.map((m) => (
          <div className="row" key={m.id}>
            <Link className="row-link" to={`/monitors/${m.id}`}><b>{m.name}</b><small>{m.type === 'HEARTBEAT' ? 'Heartbeat' : m.type === 'HTTP' ? m.url : `${typeLabels[m.type]}: ${m.url}`}</small></Link>
            <span className={`status ${m.inMaintenance ? 'MAINTENANCE' : m.status}`}>{m.inMaintenance ? 'MAINTENANCE' : m.status}</span>
            <span className="extra">{m.uptime === null ? '—' : `${m.uptime}%`}</span>
            <span className="extra">{m.latencyMs === null ? '—' : `${m.latencyMs} ms`}</span>
            <PauseButton monitor={m} onChange={() => void reload()} onError={setActionError} />
          </div>
        ))}
        {!data && !error && <div className="empty" role="status">Loading…</div>}
        {(error || actionError) && <div className="hint err" role="alert">{actionError || error}</div>}
        {data && shown.length === 0 && (
          <div className="empty">{monitors.length === 0 ? 'No monitors yet. Add one to start checking.' : 'No monitors match your search.'}</div>
        )}
      </section>
      <MonitorDialog ref={dialog} onSaved={() => void reload()} />
    </>
  )
}
