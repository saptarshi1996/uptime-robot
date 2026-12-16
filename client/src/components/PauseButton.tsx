import { useState } from 'react'
import { monitors, type Monitor } from '../api/monitors'

export function PauseButton({ monitor, onChange }: { monitor: Monitor; onChange: () => void }) {
  const [busy, setBusy] = useState(false)
  const action = monitor.status === 'PAUSED' ? 'Resume' : 'Pause'
  const toggle = async () => {
    setBusy(true)
    try {
      await (monitor.status === 'PAUSED' ? monitors.resume(monitor.id) : monitors.pause(monitor.id))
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
