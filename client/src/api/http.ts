export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function request<T>(path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, 'Cannot reach the server.')
  })
  const data = await response.json().catch(() => null)

  // An expired session on any data call sends the user back to log in.
  if (response.status === 401 && !path.startsWith('auth/')) window.location.assign('/login')

  if (!response.ok) {
    const message = response.status === 429 ? 'Too many attempts. Wait a minute and try again.' : [data?.message].flat().filter(Boolean).join('. ')
    throw new ApiError(response.status, message || 'Something went wrong.')
  }
  return data as T
}
