import { togglePause, type Monitor } from '../api/sample'

export function PauseButton({ monitor }: { monitor: Monitor }) {
  const action = monitor.status === 'PAUSED' ? 'Resume' : 'Pause'
  return (
    <button type="button" aria-label={`${action} ${monitor.name}`} onClick={() => togglePause(monitor.id)}>
      {action}
    </button>
  )
}
