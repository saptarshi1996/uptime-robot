import type { RefObject } from 'react'
import type { Monitor } from '../api/sample'

type Props = { ref: RefObject<HTMLDialogElement | null>; monitor?: Monitor }

// Saving is not wired up yet: submitting only closes the dialog.
export function MonitorDialog({ ref, monitor }: Props) {
  return (
    <dialog ref={ref}>
      <h2>{monitor ? 'Edit monitor' : 'Add monitor'}</h2>
      <form method="dialog">
        <label className="form-row">
          Name
          <input type="text" required defaultValue={monitor?.name} />
        </label>
        <label className="form-row">
          URL
          <input type="url" required placeholder="https://example.com" defaultValue={monitor?.url} />
        </label>
        <details>
          <summary>Advanced</summary>
          <label className="form-row">
            Interval (seconds)
            <input type="number" min={30} defaultValue={60} />
          </label>
          <label className="form-row">
            Timeout (seconds)
            <input type="number" min={1} max={30} defaultValue={10} />
          </label>
        </details>
        <div className="actions">
          <button type="button" onClick={() => ref.current?.close()}>Cancel</button>
          <button className="btn-primary">Save</button>
        </div>
      </form>
    </dialog>
  )
}
