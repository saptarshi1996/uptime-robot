// Sample data until the API endpoints exist. Changes reset on reload.
import { useSyncExternalStore } from 'react'

export type Status = 'UP' | 'DOWN' | 'PAUSED' | 'PENDING'

export type Monitor = {
  id: string
  name: string
  url: string
  status: Status
  uptime: number
  latencyMs: number | null
}

let monitors: Monitor[] = [
  { id: '1', name: 'My blog', url: 'https://blog.example.com', status: 'UP', uptime: 99.9, latencyMs: 212 },
  { id: '2', name: 'API', url: 'https://api.example.com/health', status: 'DOWN', uptime: 97.1, latencyMs: null },
  { id: '3', name: 'Docs', url: 'https://docs.example.com', status: 'PAUSED', uptime: 100, latencyMs: null },
]

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useMonitors = () => useSyncExternalStore(subscribe, () => monitors)

// A resumed monitor is PENDING until its next check.
export function togglePause(id: string) {
  monitors = monitors.map((m) =>
    m.id === id ? { ...m, status: m.status === 'PAUSED' ? 'PENDING' : 'PAUSED', latencyMs: null } : m,
  )
  listeners.forEach((listener) => listener())
}

export const timings = Array.from({ length: 24 }, (_, hour) => ({
  hour: `${String(hour).padStart(2, '0')}:00`,
  dns: 12 + (hour % 3) * 4,
  tcp: 22 + (hour % 4) * 3,
  tls: 35 + (hour % 5) * 4,
  firstByte: 90 + ((hour * 37) % 80),
  download: 18 + (hour % 6) * 3,
}))
