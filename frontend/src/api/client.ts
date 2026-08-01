import type { Check, Health, Monitor } from './types'

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the API')
  }

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response))
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const { detail } = await response.json()
    if (typeof detail === 'string') return detail
    // fastapi validation errors arrive as a list of issues
    if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg
  } catch {
    /* fall through to the generic message */
  }
  return `Request failed (${response.status})`
}

export const api = {
  health: () => request<Health>('/health'),
  listMonitors: () => request<Monitor[]>('/monitors'),
  createMonitor: (url: string, name?: string) =>
    request<Monitor>('/monitors', {
      method: 'POST',
      body: JSON.stringify({ url, name: name || null }),
    }),
  deleteMonitor: (id: string) => request<void>(`/monitors/${id}`, { method: 'DELETE' }),
  checkNow: (id: string) => request<Check>(`/monitors/${id}/check`, { method: 'POST' }),
  listChecks: (id: string, limit = 50) => request<Check[]>(`/monitors/${id}/checks?limit=${limit}`),
}
