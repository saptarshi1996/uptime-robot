import { useCallback, useEffect, useState } from 'react'
import { request } from './http'

export type Status = 'UP' | 'DOWN' | 'PAUSED' | 'PENDING'

export type MonitorType = 'HTTP' | 'HEARTBEAT' | 'TCP' | 'PING'

export const typeLabels: Record<MonitorType, string> = { HTTP: 'Website or API', HEARTBEAT: 'Heartbeat', TCP: 'TCP port', PING: 'Ping' }

export type Monitor = {
  id: string
  name: string
  type: MonitorType
  // A URL, host:port or host depending on the type. Empty for heartbeat monitors.
  url: string
  heartbeatToken: string | null
  lastHeartbeatAt: string | null
  intervalSeconds: number
  timeoutMs: number
  keyword: string | null
  status: Status
  sslExpiresAt: string | null
  // Percent over the last 24 hours, null before the first check.
  uptime: number | null
  latencyMs: number | null
  inMaintenance: boolean
}

export type Timing = { hour: string; dns: number; tcp: number; tls: number; firstByte: number; download: number }

export type Incident = { id: string; startedAt: string; resolvedAt: string | null; cause: string | null }

export type MaintenanceWindow = { id: string; startsAt: string; endsAt: string; note: string | null }

export type MonitorInput = { name: string; type?: MonitorType; url?: string; intervalSeconds: number; timeoutMs: number; keyword?: string }

export const monitors = {
  list: () => request<Monitor[]>('monitors'),
  get: (id: string) => request<Monitor>(`monitors/${id}`),
  timings: (id: string) => request<Timing[]>(`monitors/${id}/timings`),
  incidents: (id: string) => request<Incident[]>(`monitors/${id}/incidents`),
  maintenance: (id: string) => request<MaintenanceWindow[]>(`monitors/${id}/maintenance`),
  addMaintenance: (id: string, window: { startsAt: string; endsAt: string; note: string }) =>
    request<MaintenanceWindow>(`monitors/${id}/maintenance`, window),
  removeMaintenance: (id: string, windowId: string) =>
    request<null>(`monitors/${id}/maintenance/${windowId}`, undefined, 'DELETE'),
  create: (input: MonitorInput) => request<Monitor>('monitors', input),
  update: (id: string, input: MonitorInput) => request<Monitor>(`monitors/${id}`, input, 'PATCH'),
  pause: (id: string) => request<Monitor>(`monitors/${id}/pause`, {}),
  resume: (id: string) => request<Monitor>(`monitors/${id}/resume`, {}),
  remove: (id: string) => request<null>(`monitors/${id}`, undefined, 'DELETE'),
}

// Loads on mount and then every 15 seconds, so new check results appear.
export function usePolled<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const reload = useCallback(
    () => load().then((value) => { setData(value); setError('') }, (e: Error) => setError(e.message)),
    [load],
  )
  useEffect(() => {
    void reload()
    const timer = setInterval(() => void reload(), 15_000)
    return () => clearInterval(timer)
  }, [reload])
  return { data, error, reload }
}
