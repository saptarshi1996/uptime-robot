export type User = { id: string; email: string; verified: boolean }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, 'Cannot reach the server.')
  })
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message = response.status === 429 ? 'Too many attempts. Wait a minute and try again.' : [data?.message].flat().filter(Boolean).join('. ')
    throw new ApiError(response.status, message || 'Something went wrong.')
  }
  return data as T
}

type Message = { message: string }
type Values = Record<string, string>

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
