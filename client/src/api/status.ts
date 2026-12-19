import { request } from './http'
import type { Status } from './monitors'

export type StatusPage = { slug: string; title: string; monitorIds: string[] }

export type PublicStatus = {
  title: string
  monitors: { name: string; status: Status; inMaintenance: boolean; uptime: number | null }[]
  incidents: { monitor: string; startedAt: string; resolvedAt: string | null }[]
}

export const statusPage = {
  get: () => request<{ page: StatusPage | null }>('status-page'),
  put: (page: StatusPage) => request<{ page: StatusPage | null }>('status-page', page, 'PUT'),
  remove: () => request<null>('status-page', undefined, 'DELETE'),
  public: (slug: string) => request<PublicStatus>(`status/${encodeURIComponent(slug)}`),
}
