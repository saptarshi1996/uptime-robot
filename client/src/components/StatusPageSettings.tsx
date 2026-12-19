import { useEffect, useState, type FormEvent } from 'react'
import { monitors, type Monitor } from '../api/monitors'
import { statusPage } from '../api/status'

export function StatusPageSettings() {
  const [list, setList] = useState<Monitor[]>()
  // undefined while loading, null when there is no page yet.
  const [saved, setSaved] = useState<{ slug: string; title: string; monitorIds: string[] } | null>()
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([monitors.list(), statusPage.get()]).then(
      ([all, { page }]) => { setList(all); setSaved(page) },
      (e: Error) => { setFailed(true); setMessage(e.message) },
    )
  }, [])

  const run = async (action: () => Promise<string>) => {
    setBusy(true)
    setMessage('')
    setFailed(false)
    try {
      setMessage(await action())
    } catch (e) {
      setFailed(true)
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const page = {
      slug: String(data.get('slug')),
      title: String(data.get('title')),
      monitorIds: data.getAll('monitor').map(String),
    }
    void run(async () => {
      setSaved((await statusPage.put(page)).page)
      return 'Status page saved.'
    })
  }
  const remove = () => run(async () => {
    await statusPage.remove()
    setSaved(null)
    return 'Status page removed.'
  })

  if (saved === undefined || !list) {
    return (
      <section className="panel">
        <div className="stat-label">Public status page</div>
        <p className={failed ? 'hint err' : 'step'} role={failed ? 'alert' : 'status'}>{failed ? message : 'Loading…'}</p>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="stat-label">Public status page</div>
      <p className="step">
        {saved ? <>Live at <a href={`/status/${saved.slug}`}>{window.location.origin}/status/{saved.slug}</a></> : 'Share the state of chosen monitors with anyone, without a login.'}
      </p>
      {/* Remounts after saving so the form shows what is stored. */}
      <form key={saved ? `${saved.slug}:${saved.title}:${saved.monitorIds.join()}` : 'new'} onSubmit={save}>
        <label className="form-row">
          Address
          <input type="text" name="slug" required minLength={3} maxLength={40} placeholder="my-company" defaultValue={saved?.slug} />
        </label>
        <label className="form-row">
          Title
          <input type="text" name="title" required maxLength={100} placeholder="My Company status" defaultValue={saved?.title} />
        </label>
        <fieldset className="checks">
          <legend>Monitors to show</legend>
          {list.length === 0 && <p className="hint">Add a monitor first.</p>}
          {list.map((m) => (
            <label key={m.id} className="check-row">
              <input type="checkbox" name="monitor" value={m.id} defaultChecked={saved?.monitorIds.includes(m.id)} /> {m.name}
            </label>
          ))}
        </fieldset>
        <div className="actions">
          {saved && <button type="button" disabled={busy} onClick={() => void remove()}>Remove page</button>}
          <button className="btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
      <p className="hint">The page shows monitor names, their state and recent incident times. It never shows addresses or error details.</p>
      {message && <p className={failed ? 'hint err' : 'hint'} role={failed ? 'alert' : 'status'}>{message}</p>}
    </section>
  )
}
