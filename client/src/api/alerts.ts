import { request } from './http'

export type WebhookKind = 'slack' | 'discord'

export const alerts = {
  get: () => request<{ webhook: WebhookKind | null }>('alerts/webhook'),
  set: (url: string | null) => request<{ webhook: WebhookKind | null }>('alerts/webhook', { url }, 'PUT'),
  test: () => request<null>('alerts/webhook/test', {}),
}
