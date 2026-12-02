import { useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { timings, useMonitors } from '../api/sample'
import { MonitorDialog } from '../components/MonitorDialog'
import { PauseButton } from '../components/PauseButton'

const phases = [
  ['dns', 'DNS', '#5e72e4'],
  ['tcp', 'TCP', '#11cdef'],
  ['tls', 'TLS', '#2dce89'],
  ['firstByte', 'First byte', '#fbb140'],
  ['download', 'Download', '#f5658c'],
]

export function MonitorDetail() {
  const { id } = useParams()
  const dialog = useRef<HTMLDialogElement>(null)
  const monitor = useMonitors().find((m) => m.id === id)
  if (!monitor) return <p className="notfound">Monitor not found. <Link to="/">Back</Link></p>

  return (
    <>
      <div className="page-head">
        <div><h1>{monitor.name}</h1><p className="page-sub">Health, response times and incidents for {monitor.url}</p></div>
        <div className="actions">
          <PauseButton monitor={monitor} />
          <button onClick={() => dialog.current?.showModal()}>Edit</button>
        </div>
      </div>
      <div className="stats">
        <div className="panel"><div className="stat-label">Status</div><div className="stat-value"><span className={`status ${monitor.status}`}>{monitor.status}</span></div></div>
        <div className="panel"><div className="stat-label">Uptime 24h</div><div className="stat-value">{monitor.uptime}%</div></div>
        <div className="panel"><div className="stat-label">Latency</div><div className="stat-value">{monitor.latencyMs === null ? '—' : `${monitor.latencyMs} ms`}</div></div>
        <div className="panel"><div className="stat-label">SSL expires</div><div className="stat-value">42 days</div></div>
      </div>
      <section className="panel flush">
        <div className="panel-head"><h2>Response time (ms), sample</h2></div>
        <div className="panel-body">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={timings}>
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
        <div className="panel-head"><h2>Incidents, sample</h2></div>
        <table>
          <thead><tr><th>Started</th><th>Duration</th><th>Cause</th></tr></thead>
          <tbody><tr><td>2 Dec, 14:05</td><td>6 min</td><td>HTTP 503</td></tr></tbody>
        </table>
      </section>
      <MonitorDialog ref={dialog} monitor={monitor} />
    </>
  )
}
