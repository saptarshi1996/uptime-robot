import { useState, type FormEvent, type RefObject } from 'react'
import { monitors, typeLabels, type Monitor, type MonitorType } from '../api/monitors'

type Props = { ref: RefObject<HTMLDialogElement | null>; monitor?: Monitor; onSaved: () => void }

export function MonitorDialog({ ref, monitor, onSaved }: Props) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [type, setType] = useState<MonitorType>('HTTP')
  const kind = monitor?.type ?? type
  const heartbeat = kind === 'HEARTBEAT'
  const address = {
    HTTP: { label: 'URL', placeholder: 'https://example.com' },
    TCP: { label: 'Host and port', placeholder: 'example.com:5432' },
    PING: { label: 'Host', placeholder: 'example.com' },
    HEARTBEAT: { label: '', placeholder: '' },
  }[kind]

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input = {
      name: String(form.get('name')),
      ...(!monitor && { type }),
      ...(!heartbeat && { url: String(form.get('url')) }),
      intervalSeconds: Number(form.get('interval')),
      timeoutMs: Number(form.get('timeout') ?? 10) * 1000,
      ...(kind === 'HTTP' && { keyword: String(form.get('keyword') ?? '') }),
    }
    setBusy(true)
    setError('')
    try {
      await (monitor ? monitors.update(monitor.id, input) : monitors.create(input))
      ref.current?.close()
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={ref}>
      <h2>{monitor ? 'Edit monitor' : 'Add monitor'}</h2>
      {/* Remounts when the monitor changes, so the fields show saved values. */}
      <form key={monitor ? `${monitor.id}:${monitor.name}:${monitor.url}:${monitor.intervalSeconds}:${monitor.timeoutMs}:${monitor.keyword}` : 'new'} onSubmit={(e) => void submit(e)}>
        <label className="form-row">
          Name
          <input type="text" name="name" required maxLength={100} defaultValue={monitor?.name} />
        </label>
        {!monitor && (
          <label className="form-row">
            Type
            <select value={type} onChange={(e) => setType(e.target.value as MonitorType)}>
              {(Object.keys(typeLabels) as MonitorType[]).map((t) => (
                <option key={t} value={t}>{t === 'HEARTBEAT' ? 'Heartbeat (a job pings us)' : typeLabels[t]}</option>
              ))}
            </select>
          </label>
        )}
        {!heartbeat && (
          <>
            <label className="form-row">
              {address.label}
              <input type={kind === 'HTTP' ? 'url' : 'text'} name="url" required placeholder={address.placeholder} defaultValue={monitor?.url} />
            </label>
            {kind === 'HTTP' && (
              <label className="form-row">
                Keyword (optional)
                <input type="text" name="keyword" maxLength={200} placeholder="Text the page must contain" defaultValue={monitor?.keyword ?? ''} />
              </label>
            )}
          </>
        )}
        {heartbeat && <p className="hint">You get a private ping address after saving. Call it from your job every interval.</p>}
        <details open={heartbeat}>
          <summary>Advanced</summary>
          <label className="form-row">
            {heartbeat ? 'Expected every (seconds)' : 'Interval (seconds)'}
            <input type="number" name="interval" min={30} max={86400} defaultValue={monitor?.intervalSeconds ?? 60} />
          </label>
          {!heartbeat && (
            <label className="form-row">
              Timeout (seconds)
              <input type="number" name="timeout" min={1} max={30} defaultValue={(monitor?.timeoutMs ?? 10000) / 1000} />
            </label>
          )}
        </details>
        {error && <p className="hint err" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={() => ref.current?.close()}>Cancel</button>
          <button className="btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </dialog>
  )
}
