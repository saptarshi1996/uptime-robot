import { useState } from 'react'
import { monitors, type Monitor } from '../api/monitors'

export function PauseButton({ monitor, onChange, onError }: { monitor: Monitor; onChange: () => void; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false)
  const action = monitor.status === 'PAUSED' ? 'Resume' : 'Pause'
  const toggle = async () => {
    setBusy(true)
    onError('')
    try {
      await (monitor.status === 'PAUSED' ? monitors.resume(monitor.id) : monitors.pause(monitor.id))
    } catch (e) {
      onError((e as Error).message)
    } finally {
      setBusy(false)
      onChange()
    }
  }
  return (
    <button type="button" disabled={busy} aria-label={`${action} ${monitor.name}`} onClick={() => void toggle()}>
      {action}
    </button>
  )
}
