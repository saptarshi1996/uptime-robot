import { request as send } from './http'

export type User = { id: string; email: string; verified: boolean }

export { ApiError } from './http'

type Message = { message: string }
type Values = Record<string, string>

const request = <T>(path: string, body?: object, method?: string) => send<T>(`auth/${path}`, body, method)

export const auth = {
  me: () => request<User>('me'),
  login: (values: Values) => request<User>('login', values),
  logout: () => request('logout', undefined, 'POST'),
  register: (values: Values) => request<Message>('register', values),
  resend: (values: Values) => request<Message>('resend-verification', values),
  verify: (values: Values) => request('verify', values),
  forgotPassword: (values: Values) => request<Message>('forgot-password', values),
  resetPassword: (values: Values) => request('reset-password', values),
}
