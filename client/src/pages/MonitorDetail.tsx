import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monitors, usePolled } from '../api/monitors'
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
  const [now] = useState(() => Date.now())
  const { data: monitor, error, reload } = usePolled(useCallback(() => monitors.get(id), [id]))
  const { data: timings = [] } = usePolled(useCallback(() => monitors.timings(id), [id]))
  if (error && !monitor) return <p className="notfound">{error} <Link to="/">Back</Link></p>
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
  const chart = timings.map((t) => ({ ...t, hour: `${String(new Date(t.hour).getHours()).padStart(2, '0')}:00` }))

  return (
    <>
      <div className="page-head">
        <div><h1>{monitor.name}</h1><p className="page-sub">Health, response times and incidents for {monitor.url}</p></div>
        <div className="actions">
          <PauseButton monitor={monitor} onChange={() => void reload()} onError={setActionError} />
          <button onClick={() => dialog.current?.showModal()}>Edit</button>
          <button onClick={() => void remove()}>Delete</button>
        </div>
      </div>
      {actionError && <p className="hint err" role="alert">{actionError}</p>}
      <div className="stats">
        <div className="panel"><div className="stat-label">Status</div><div className="stat-value"><span className={`status ${monitor.status}`}>{monitor.status}</span></div></div>
        <div className="panel"><div className="stat-label">Uptime 24h</div><div className="stat-value">{monitor.uptime === null ? '—' : `${monitor.uptime}%`}</div></div>
        <div className="panel"><div className="stat-label">Latency</div><div className="stat-value">{monitor.latencyMs === null ? '—' : `${monitor.latencyMs} ms`}</div></div>
        <div className="panel"><div className="stat-label">SSL expires</div><div className="stat-value">{sslDays === null ? '—' : sslDays < 0 ? 'Expired' : `${sslDays} days`}</div></div>
      </div>
      <section className="panel flush">
        <div className="panel-head"><h2>Response time (ms), last 24 hours</h2></div>
        <div className="panel-body">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chart}>
              <CartesianGrid stroke="#222d4d" vertical={false} />
              <XAxis dataKey="hour" stroke="#8995b8" />
              <YAxis stroke="#8995b8" width={40} />
              <Tooltip contentStyle={{ background: '#0a1022', border: '1px solid #222d4d' }} />
              <Legend />
              {phases.map(([key, name, color]) => (
                <Area key={key} isAnimationActive={false} dataKey={key} name={name} stackId="t" stroke={color} fill={color} fillOpacity={0.35} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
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
      <MonitorDialog ref={dialog} monitor={monitor} onSaved={() => void reload()} />
    </>
  )
}
