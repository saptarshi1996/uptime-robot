import { useState, type FormEvent, type RefObject } from 'react'
import { monitors, type Monitor } from '../api/monitors'

type Props = { ref: RefObject<HTMLDialogElement | null>; monitor?: Monitor; onSaved: () => void }

export function MonitorDialog({ ref, monitor, onSaved }: Props) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input = {
      name: String(form.get('name')),
      url: String(form.get('url')),
      intervalSeconds: Number(form.get('interval')),
      timeoutMs: Number(form.get('timeout')) * 1000,
      keyword: String(form.get('keyword')),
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
        <label className="form-row">
          URL
          <input type="url" name="url" required placeholder="https://example.com" defaultValue={monitor?.url} />
        </label>
        <label className="form-row">
          Keyword (optional)
          <input type="text" name="keyword" maxLength={200} placeholder="Text the page must contain" defaultValue={monitor?.keyword ?? ''} />
        </label>
        <details>
          <summary>Advanced</summary>
          <label className="form-row">
            Interval (seconds)
            <input type="number" name="interval" min={30} max={86400} defaultValue={monitor?.intervalSeconds ?? 60} />
          </label>
          <label className="form-row">
            Timeout (seconds)
            <input type="number" name="timeout" min={1} max={30} defaultValue={(monitor?.timeoutMs ?? 10000) / 1000} />
          </label>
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
