export const API_URL = '/api/data'

export function apiFetch(url: string, options?: RequestInit) {
  const headers = new Headers(options?.headers)
  headers.set('ngrok-skip-browser-warning', '1')
  return fetch(url, { ...options, headers })
}
