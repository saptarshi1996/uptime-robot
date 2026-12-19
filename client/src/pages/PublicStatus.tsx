import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { usePolled } from '../api/monitors'
import { statusPage } from '../api/status'

// Not logged in: this page is for anyone with the link.
export function PublicStatus() {
  const { slug = '' } = useParams()
  const { data, error } = usePolled(useCallback(() => statusPage.public(slug), [slug]))

  const label = (m: NonNullable<typeof data>['monitors'][number]) => (m.inMaintenance ? 'MAINTENANCE' : m.status)
  const down = data?.monitors.filter((m) => !m.inMaintenance && m.status === 'DOWN').length ?? 0
  const title = data?.title ?? (error ? 'Status page not found' : 'Loading…')

  return (
    <div className="app public">
      <div className="main">
        <header className="topbar">
          <nav className="crumbs" aria-label="Breadcrumb">Status / <b aria-current="page">{data?.title ?? slug}</b></nav>
        </header>
        <main className="content">
          <div className="page-head">
            <div>
              <h1>{title}</h1>
              <p className="page-sub">
                {data ? (down > 0 ? `${down} ${down === 1 ? 'service is' : 'services are'} down.` : 'All services are running normally.') : error || 'Fetching the current status.'}
              </p>
            </div>
          </div>
          {data && (
            <>
              <section className="panel flush">
                <div className="panel-head"><h2>Services</h2></div>
                <div className="row row-head status-row">
                  <span>Service</span><span>Status</span><span>Uptime 24h</span>
                </div>
                {data.monitors.map((m) => (
                  <div className="row status-row" key={m.name}>
                    <b>{m.name}</b>
                    <span className={`status ${label(m)}`}>{label(m)}</span>
                    <span>{m.uptime === null ? '—' : `${m.uptime}%`}</span>
                  </div>
                ))}
                {data.monitors.length === 0 && <div className="empty">No services are shown on this page.</div>}
              </section>
              <section className="panel flush">
                <div className="panel-head"><h2>Incidents, last 7 days</h2></div>
                <table>
                  <thead><tr><th>Service</th><th>Started</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.incidents.map((i) => (
                      <tr key={`${i.monitor}${i.startedAt}`}>
                        <td>{i.monitor}</td>
                        <td>{new Date(i.startedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                        <td><span className={`status ${i.resolvedAt ? 'UP' : 'DOWN'}`}>{i.resolvedAt ? 'Resolved' : 'Ongoing'}</span></td>
                      </tr>
                    ))}
                    {data.incidents.length === 0 && <tr><td colSpan={3}>No incidents.</td></tr>}
                  </tbody>
                </table>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
