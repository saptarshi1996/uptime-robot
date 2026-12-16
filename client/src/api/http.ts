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

  if (!response.ok) {
    const message = response.status === 429 ? 'Too many attempts. Wait a minute and try again.' : [data?.message].flat().filter(Boolean).join('. ')
    throw new ApiError(response.status, message || 'Something went wrong.')
  }
  return data as T
}
