import { useCallback, useState, type FormEvent } from 'react'
import { monitors, usePolled } from '../api/monitors'

const when = (iso: string) =>
  new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function MaintenancePanel({ monitorId, onChange }: { monitorId: string; onChange: () => void }) {
  const { data: windows = [], reload } = usePolled(useCallback(() => monitors.maintenance(monitorId), [monitorId]))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await reload()
      onChange()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    // datetime-local gives local time without a zone, so convert it to an exact instant.
    const window = {
      startsAt: new Date(String(data.get('start'))).toISOString(),
      endsAt: new Date(String(data.get('end'))).toISOString(),
      note: String(data.get('note')),
    }
    void act(async () => {
      await monitors.addMaintenance(monitorId, window)
      form.reset()
    })
  }

  return (
    <section className="panel flush">
      <div className="panel-head"><h2>Maintenance windows</h2></div>
      <p className="hint">During a window, failed checks are recorded but do not mark the monitor down or send alerts.</p>
      <table>
        <thead><tr><th>Starts</th><th>Ends</th><th>Note</th><th>Action</th></tr></thead>
        <tbody>
          {windows.map((w) => (
            <tr key={w.id}>
              <td>{when(w.startsAt)}</td>
              <td>{when(w.endsAt)}</td>
              <td>{w.note ?? '—'}</td>
              <td><button type="button" disabled={busy} onClick={() => void act(() => monitors.removeMaintenance(monitorId, w.id))}>Cancel</button></td>
            </tr>
          ))}
          {windows.length === 0 && <tr><td colSpan={4}>No windows planned.</td></tr>}
        </tbody>
      </table>
      <form className="panel-body" onSubmit={add}>
        <label className="form-row">
          Starts
          <input type="datetime-local" name="start" required />
        </label>
        <label className="form-row">
          Ends
          <input type="datetime-local" name="end" required />
        </label>
        <label className="form-row">
          Note (optional)
          <input type="text" name="note" maxLength={200} />
        </label>
        {error && <p className="hint err" role="alert">{error}</p>}
        <div className="actions"><button className="btn-primary" disabled={busy}>Plan maintenance</button></div>
      </form>
    </section>
  )
}
