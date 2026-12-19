import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monitors, typeLabels, usePolled } from '../api/monitors'
import { MaintenancePanel } from '../components/MaintenancePanel'
import { MonitorDialog } from '../components/MonitorDialog'
import { PauseButton } from '../components/PauseButton'

const phases = [
  ['dns', 'DNS', '#5e72e4'],
  ['tcp', 'TCP', '#11cdef'],
  ['tls', 'TLS', '#2dce89'],
  ['firstByte', 'First byte', '#fbb140'],
  ['download', 'Download', '#f5658c'],
]

function duration(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours} h ${minutes % 60} min` : `${Math.floor(hours / 24)} d ${hours % 24} h`
}

export function MonitorDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const { data: incidents = [] } = usePolled(useCallback(() => monitors.incidents(id), [id]))
  const [actionError, setActionError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  const { data: monitor, error, reload } = usePolled(useCallback(() => monitors.get(id), [id]))
  const { data: timings = [] } = usePolled(useCallback(() => monitors.timings(id), [id]))
  if (error && !monitor) {
    return (
      <div className="page-head">
        <div><h1>Monitor not found</h1><p className="page-sub">{error === 'Monitor not found' ? 'It may have been deleted.' : error} <Link to="/">Back to monitors</Link></p></div>
      </div>
    )
  }
  if (!monitor) return <p className="hint content" role="status">Loading…</p>

  const remove = async () => {
    if (!window.confirm(`Delete ${monitor.name}? Its check history is deleted too.`)) return
    try {
      await monitors.remove(monitor.id)
      navigate('/')
    } catch (e) {
      setActionError((e as Error).message)
    }
  }
  const sslDays = monitor.sslExpiresAt ? Math.floor((new Date(monitor.sslExpiresAt).getTime() - now) / 86_400_000) : null
  // One bar per hour for the last 24 hours, empty where there were no checks.
  const HOUR = 3_600_000
  const byHour = new Map(timings.map((t) => [new Date(t.hour).getTime(), t]))
  const chart = Array.from({ length: 24 }, (_, i) => {
    const start = Math.floor(now / HOUR) * HOUR - (23 - i) * HOUR
    const t = byHour.get(start)
    return {
      hour: new Date(start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dns: t?.dns ?? 0, tcp: t?.tcp ?? 0, tls: t?.tls ?? 0, firstByte: t?.firstByte ?? 0, download: t?.download ?? 0,
    }
  })

  return (
    <>
      <div className="page-head">
        <div><h1>{monitor.name}</h1><p className="page-sub">{monitor.type === 'HEARTBEAT' ? 'Health and incidents for this heartbeat' : `Health, response times and incidents for ${monitor.type === 'HTTP' ? monitor.url : `${typeLabels[monitor.type]} ${monitor.url}`}`}</p></div>
        <div className="actions">
          <PauseButton monitor={monitor} onChange={() => void reload()} onError={setActionError} />
          <button onClick={() => dialog.current?.showModal()}>Edit</button>
          <button onClick={() => void remove()}>Delete</button>
        </div>
      </div>
      {actionError && <p className="hint err" role="alert">{actionError}</p>}
      <div className="stats">
        <div className="panel"><div className="stat-label">Status</div><div className="stat-value"><span className={`status ${monitor.inMaintenance ? 'MAINTENANCE' : monitor.status}`}>{monitor.inMaintenance ? 'MAINTENANCE' : monitor.status}</span></div></div>
        <div className="panel"><div className="stat-label">Uptime 24h</div><div className="stat-value">{monitor.uptime === null ? '—' : `${monitor.uptime}%`}</div></div>
        <div className="panel"><div className="stat-label">Latency</div><div className="stat-value">{monitor.latencyMs === null ? '—' : `${monitor.latencyMs} ms`}</div></div>
        {monitor.type === 'HEARTBEAT' ? (
          <div className="panel"><div className="stat-label">Last heartbeat</div><div className="stat-value">{monitor.lastHeartbeatAt ? new Date(monitor.lastHeartbeatAt).toLocaleTimeString() : 'None yet'}</div></div>
        ) : monitor.type !== 'HTTP' ? (
          <div className="panel"><div className="stat-label">Check type</div><div className="stat-value">{typeLabels[monitor.type]}</div></div>
        ) : (
          <div className="panel"><div className="stat-label">SSL expires</div><div className="stat-value">{sslDays === null ? '—' : sslDays < 0 ? 'Expired' : `${sslDays} days`}</div></div>
        )}
      </div>
      {monitor.type === 'HEARTBEAT' && (
        <section className="panel">
          <div className="stat-label">Ping address</div>
          <p className="step"><code>{`${window.location.origin}/api/heartbeat/${monitor.heartbeatToken}`}</code></p>
          <p className="hint">Call it with GET or POST every {monitor.intervalSeconds} seconds, for example <code>curl -fsS {window.location.origin}/api/heartbeat/…</code> at the end of a cron job. Keep the address private. It is down after {Math.round(monitor.intervalSeconds * 1.5)} seconds without a call.</p>
        </section>
      )}
      {(monitor.type === 'HTTP' || monitor.type === 'TCP') && (
      <section className="panel flush">
        <div className="panel-head"><h2>Response time (ms), last 24 hours</h2></div>
        <div className="panel-body">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chart}>
              <CartesianGrid stroke="#222d4d" vertical={false} />
              <XAxis dataKey="hour" stroke="#8995b8" interval={3} />
              <YAxis stroke="#8995b8" width={40} />
              <Tooltip cursor={{ fill: '#ffffff10' }} contentStyle={{ background: '#0a1022', border: '1px solid #222d4d' }} />
              <Legend />
              {phases.map(([key, name, color]) => (
                <Bar key={key} isAnimationActive={false} dataKey={key} name={name} stackId="t" fill={color} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      )}
      <section className="panel flush">
        <div className="panel-head"><h2>Incidents</h2></div>
        <table>
          <thead><tr><th>Started</th><th>Status</th><th>Duration</th><th>Cause</th></tr></thead>
          <tbody>
            {incidents.map((i) => (
              <tr key={i.id}>
                <td>{new Date(i.startedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                <td><span className={`status ${i.resolvedAt ? 'UP' : 'DOWN'}`}>{i.resolvedAt ? 'Resolved' : 'Ongoing'}</span></td>
                <td>{i.resolvedAt ? duration(new Date(i.resolvedAt).getTime() - new Date(i.startedAt).getTime()) : '—'}</td>
                <td>{i.cause ?? 'Unknown'}</td>
              </tr>
            ))}
            {incidents.length === 0 && <tr><td colSpan={4}>No incidents.</td></tr>}
          </tbody>
        </table>
      </section>
      <MaintenancePanel monitorId={monitor.id} onChange={() => void reload()} />
      <MonitorDialog ref={dialog} monitor={monitor} onSaved={() => void reload()} />
    </>
  )
}
